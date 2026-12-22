// Exact behavior migrated from progress-sync-client.js into strict TypeScript.
import { mergeProgress, normalizeProgress, sameProgress } from "./progress-sync-data";
import type {
  ProgressSyncOptions,
  ProgressSyncPayload,
  ProgressSyncResult,
  ProgressSyncSession
} from "../../shared/models/progress-sync";

const endpoint = "/api/progress/v1";
const codePattern = /^LS1-([a-zA-Z0-9_-]{43})$/;
const maxClearBytes = 2 * 1024 * 1024;
const maxEnvelopeBytes = 384 * 1024;
const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder();

interface SealedEnvelope {
  v: 1;
  iv: string;
  data: string;
  encoding: "json" | "gzip";
}

interface RemoteSyncResponse {
  revision: number;
  savedAt: number | null;
  sealed?: unknown;
}

function base64url(bytes: Uint8Array): string {
  let binary = "";
  for (let offset = 0; offset < bytes.length; offset += 8192) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + 8192));
  }
  return btoa(binary).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
}

function decode(value: string): Uint8Array<ArrayBuffer> {
  const raw = atob(value.replaceAll("-", "+").replaceAll("_", "/"));
  const bytes = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) {
    bytes[i] = raw.charCodeAt(i);
  }
  return bytes;
}

export function makeLinkCode(): string {
  return "LS1-" + base64url(crypto.getRandomValues(new Uint8Array(32)));
}

export function readLinkCode(input: string | null | undefined): string | null {
  const code = input?.trim();
  const match = codePattern.exec(code || "");
  return match && base64url(decode(match[1])) === match[1] ? code! : null;
}

async function streamBytes(stream: ReadableStream<Uint8Array>, maximum: number): Promise<Uint8Array<ArrayBuffer>> {
  const reader = stream.getReader();
  const chunks: Uint8Array[] = [];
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
  } finally {
    reader.releaseLock();
  }
  const bytes = new Uint8Array(new ArrayBuffer(length));
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.length;
  }
  return bytes;
}

async function credentials(code: string): Promise<{ key: CryptoKey; token: string }> {
  if (!readLinkCode(code)) throw new Error("code");
  if (!globalThis.crypto?.subtle) throw new Error("secure_context");
  const secret = decode(code.slice(4));
  const key = await crypto.subtle.importKey("raw", secret, "AES-GCM", false, ["encrypt", "decrypt"]);
  const digest = await crypto.subtle.digest("SHA-256", textEncoder.encode("Learn Step progress lookup v1:" + code));
  const token = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
  return { key, token };
}

const associated = (encoding: "json" | "gzip"): Uint8Array<ArrayBuffer> => {
  const encoded = textEncoder.encode("Learn Step progress v1:" + encoding);
  const copy = new Uint8Array(new ArrayBuffer(encoded.byteLength));
  copy.set(encoded);
  return copy;
};

async function seal(progress: ProgressSyncPayload, key: CryptoKey): Promise<string> {
  let bytes: Uint8Array<ArrayBuffer> = new Uint8Array(textEncoder.encode(JSON.stringify(progress)));
  if (bytes.length > maxClearBytes) throw new Error("limit");
  let encoding: "json" | "gzip" = "json";
  if (typeof CompressionStream === "function") {
    bytes = await streamBytes(
      new Blob([bytes]).stream().pipeThrough(new CompressionStream("gzip")),
      maxEnvelopeBytes
    );
    encoding = "gzip";
  }
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const data = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv, additionalData: associated(encoding) },
    key,
    bytes
  );
  const envelope: SealedEnvelope = {
    v: 1,
    iv: base64url(iv),
    data: base64url(new Uint8Array(data)),
    encoding
  };
  const serialized = JSON.stringify(envelope);
  if (serialized.length > maxEnvelopeBytes) throw new Error("limit");
  return serialized;
}

async function unseal(value: unknown, key: CryptoKey): Promise<ProgressSyncPayload> {
  if (!value || typeof value !== "object") throw new Error("invalid_progress");
  const envelope = value as Record<string, unknown>;
  const encoding = envelope["encoding"];
  const iv = envelope["iv"];
  const data = envelope["data"];
  if (
    envelope["v"] !== 1 ||
    (encoding !== "json" && encoding !== "gzip") ||
    typeof iv !== "string" ||
    typeof data !== "string" ||
    iv.length !== 16 ||
    data.length > maxEnvelopeBytes
  ) {
    throw new Error("invalid_progress");
  }
  const decrypted = await crypto.subtle.decrypt(
    {
      name: "AES-GCM",
      iv: decode(iv),
      additionalData: associated(encoding)
    },
    key,
    decode(data)
  );
  let bytes = new Uint8Array(decrypted);
  if (encoding === "gzip") {
    if (typeof DecompressionStream !== "function") throw new Error("compression");
    bytes = await streamBytes(
      new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip")),
      maxClearBytes
    );
  }
  const raw: unknown = JSON.parse(textDecoder.decode(bytes));
  if (!raw || typeof raw !== "object" || (raw as Record<string, unknown>)["version"] !== 1) {
    throw new Error("invalid_progress");
  }
  return normalizeProgress(raw);
}

export async function createSyncClient(
  code: string,
  fetcher: typeof globalThis.fetch = globalThis.fetch
): Promise<ProgressSyncSession> {
  const { key, token } = await credentials(code);

  async function request(method: "GET" | "PUT", data?: string, revision?: number): Promise<Response> {
    const headers: Record<string, string> = { Authorization: "Bearer " + token };
    if (data) headers["Content-Type"] = "application/json";
    if (revision !== undefined) headers["If-Match"] = `"${revision}"`;
    return fetcher(endpoint, {
      method,
      headers,
      body: data,
      cache: "no-store",
      signal: AbortSignal.timeout?.(12_000)
    });
  }

  async function current(): Promise<RemoteSyncResponse & { progress: ProgressSyncPayload }> {
    const response = await request("GET");
    if (!response.ok) throw new Error("unavailable");
    const saved = (await response.json()) as RemoteSyncResponse;
    if (
      !Number.isSafeInteger(saved.revision) ||
      saved.revision < 0 ||
      Boolean(saved.sealed) !== Boolean(saved.revision)
    ) {
      throw new Error("invalid_progress");
    }
    const progress = saved.sealed ? await unseal(saved.sealed, key) : normalizeProgress();
    return { ...saved, progress };
  }

  return {
    async sync(
      local: ProgressSyncPayload,
      { join = false }: ProgressSyncOptions = {}
    ): Promise<ProgressSyncResult> {
      for (let retry = 0; retry < 4; retry++) {
        const remote = await current();
        if (!remote.revision && join) throw new Error("code_not_found");
        const progress = mergeProgress(local, remote.progress);
        if (remote.revision && sameProgress(progress, remote.progress)) {
          return { progress, savedAt: remote.savedAt };
        }
        const response = await request("PUT", await seal(progress, key), remote.revision);
        if (response.status === 412) continue;
        if (!response.ok) throw new Error(response.status === 413 ? "limit" : "unavailable");
        const result = (await response.json()) as { savedAt: number | null };
        return { progress, savedAt: result.savedAt };
      }
      throw new Error("revision_changed");
    }
  };
}
