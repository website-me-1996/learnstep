import { mergeProgress, normalizeProgress, sameProgress } from "./progress-sync-data.js";

const endpoint = "/api/progress/v1";
const codePattern = /^LS1-([a-zA-Z0-9_-]{43})$/;
const maxClearBytes = 2 * 1024 * 1024;
const maxEnvelopeBytes = 384 * 1024;
const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder();

function base64url(bytes) {
  let binary = "";
  for (let offset = 0; offset < bytes.length; offset += 8192) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + 8192));
  }
  return btoa(binary).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
}

function decode(value) {
  return Uint8Array.from(atob(value.replaceAll("-", "+").replaceAll("_", "/")), character => character.charCodeAt(0));
}

export function makeLinkCode() {
  return "LS1-" + base64url(crypto.getRandomValues(new Uint8Array(32)));
}

export function readLinkCode(input) {
  const code = input?.trim();
  const match = codePattern.exec(code || "");
  return match && base64url(decode(match[1])) === match[1] ? code : null;
}

async function streamBytes(stream, maximum) {
  const reader = stream.getReader();
  const chunks = [];
  let length = 0;
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      length += value.byteLength;
      if (length > maximum) {
        await reader.cancel();
        throw new Error("limit");
      }
      chunks.push(value);
    }
  } finally { reader.releaseLock(); }
  const bytes = new Uint8Array(length);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.length;
  }
  return bytes;
}

async function credentials(code) {
  if (!readLinkCode(code)) throw new Error("code");
  if (!globalThis.crypto?.subtle) throw new Error("secure_context");
  const secret = decode(code.slice(4));
  const key = await crypto.subtle.importKey("raw", secret, "AES-GCM", false, ["encrypt", "decrypt"]);
  const digest = await crypto.subtle.digest("SHA-256", textEncoder.encode("Learn Step progress lookup v1:" + code));
  const token = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
  return { key, token };
}

const associated = encoding => textEncoder.encode("Learn Step progress v1:" + encoding);

async function seal(progress, key) {
  let bytes = textEncoder.encode(JSON.stringify(progress));
  if (bytes.length > maxClearBytes) throw new Error("limit");
  let encoding = "json";
  if (typeof CompressionStream === "function") {
    bytes = await streamBytes(new Blob([bytes]).stream().pipeThrough(new CompressionStream("gzip")), maxEnvelopeBytes);
    encoding = "gzip";
  }
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const data = await crypto.subtle.encrypt({ name: "AES-GCM", iv, additionalData: associated(encoding) }, key, bytes);
  const envelope = JSON.stringify({ v: 1, iv: base64url(iv), data: base64url(new Uint8Array(data)), encoding });
  if (envelope.length > maxEnvelopeBytes) throw new Error("limit");
  return envelope;
}

async function unseal(value, key) {
  if (!value || value.v !== 1 || !["json", "gzip"].includes(value.encoding) || typeof value.iv !== "string" ||
      typeof value.data !== "string" || value.iv.length !== 16 || value.data.length > maxEnvelopeBytes) throw new Error("invalid_progress");
  const decrypted = await crypto.subtle.decrypt({
    name: "AES-GCM", iv: decode(value.iv), additionalData: associated(value.encoding)
  }, key, decode(value.data));
  let bytes = new Uint8Array(decrypted);
  if (value.encoding === "gzip") {
    if (typeof DecompressionStream !== "function") throw new Error("compression");
    bytes = await streamBytes(new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip")), maxClearBytes);
  }
  const raw = JSON.parse(textDecoder.decode(bytes));
  if (raw?.version !== 1) throw new Error("invalid_progress");
  return normalizeProgress(raw);
}

export async function createSyncClient(code, fetcher = globalThis.fetch) {
  const { key, token } = await credentials(code);
  async function request(method, data, revision) {
    const headers = { Authorization: "Bearer " + token };
    if (data) headers["Content-Type"] = "application/json";
    if (revision !== undefined) headers["If-Match"] = `"${revision}"`;
    return fetcher(endpoint, { method, headers, body: data, cache: "no-store",
      signal: AbortSignal.timeout?.(12_000) });
  }
  async function current() {
    const response = await request("GET");
    if (!response.ok) throw new Error("unavailable");
    const saved = await response.json();
    if (!Number.isSafeInteger(saved.revision) || saved.revision < 0 || Boolean(saved.sealed) !== Boolean(saved.revision)) {
      throw new Error("invalid_progress");
    }
    const progress = saved.sealed ? await unseal(saved.sealed, key) : normalizeProgress();
    return { ...saved, progress };
  }
  return {
    async sync(local, { join = false } = {}) {
      for (let retry = 0; retry < 4; retry++) {
        const remote = await current();
        if (!remote.revision && join) throw new Error("code_not_found");
        const progress = mergeProgress(local, remote.progress);
        if (remote.revision && sameProgress(progress, remote.progress)) return { progress, savedAt: remote.savedAt };
        const response = await request("PUT", await seal(progress, key), remote.revision);
        if (response.status === 412) continue;
        if (!response.ok) throw new Error(response.status === 413 ? "limit" : "unavailable");
        const result = await response.json();
        return { progress, savedAt: result.savedAt };
      }
      throw new Error("revision_changed");
    }
  };
}
