import {accountCloud, accountSnapshot} from "./account-cloud-worker.js";
// The hosting worker stores sealed progress and a revision in one SQLite-backed
// Durable Object per linking code. The encryption key stays in the browser.
const endpoint = "/api/progress/v1";
const maxEnvelope = 384 * 1024;
const tokenPattern = /^Bearer ([a-f0-9]{64})$/;
const encoded = /^[A-Za-z0-9_-]+$/;

function json(value, status = 200, headers = {}) {
  return Response.json(value, {
    status,
    headers: { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff", ...headers }
  });
}

async function readEnvelope(request) {
  const declared = Number(request.headers.get("Content-Length"));
  if (declared > maxEnvelope) return { error: 413 };
  if (!request.body) return { error: 400 };
  const reader = request.body.getReader();
  let bytes = 0;
  let text = "";
  const decoder = new TextDecoder("utf-8", { fatal: true });
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > maxEnvelope) {
        await reader.cancel();
        return { error: 413 };
      }
      text += decoder.decode(value, { stream: true });
    }
    text += decoder.decode();
    const parsed = JSON.parse(text);
    if (!parsed || parsed.v !== 1 || typeof parsed.iv !== "string" || parsed.iv.length !== 16 || !encoded.test(parsed.iv) ||
        typeof parsed.data !== "string" || parsed.data.length < 24 || !encoded.test(parsed.data) ||
        !["json", "gzip"].includes(parsed.encoding)) return { error: 400 };
    return { sealed: { v: 1, iv: parsed.iv, data: parsed.data, encoding: parsed.encoding } };
  } catch {
    return { error: 400 };
  } finally { reader.releaseLock(); }
}

export class LearnerProgress {
  constructor(context) { this.storage = context.storage; }

  async fetch(request) {
    if (new URL(request.url).pathname === "/internal/account-snapshot") return accountSnapshot(request,this.storage);
    if (request.method === "GET") {
      const current = await this.storage.get("progress");
      return json(current || { revision: 0, sealed: null, savedAt: null });
    }
    const match = /^"(\d{1,12})"$/.exec(request.headers.get("If-Match") || "");
    if (!match) return json({ error: "revision_required" }, 428);
    const revision = Number(match[1]);
    if (request.method === "DELETE") {
      return this.storage.transaction(async transaction => {
        const current = await transaction.get("progress");
        if (!current || current.revision !== revision) return json({ error: "revision_changed" }, 412);
        await transaction.delete("progress");
        return json({ removed: true });
      });
    }
    const envelope = await readEnvelope(request);
    if (envelope.error) return json({ error: envelope.error === 413 ? "limit" : "invalid_progress" }, envelope.error);
    return this.storage.transaction(async transaction => {
      const current = await transaction.get("progress");
      if ((current?.revision || 0) !== revision) return json({ error: "revision_changed" }, 412);
      const saved = { revision: revision + 1, savedAt: Date.now(), sealed: envelope.sealed };
      await transaction.put("progress", saved);
      return json({ revision: saved.revision, savedAt: saved.savedAt });
    });
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname.startsWith("/api/account/")) return accountCloud(request,env);
    if (!url.pathname.startsWith("/api/progress/")) return env.ASSETS.fetch(request);
    if (url.pathname === `${endpoint}/status` && request.method === "GET") {
      return json({ available: Boolean(env.LEARNER_PROGRESS), maxBytes: maxEnvelope });
    }
    if (url.pathname !== endpoint) return json({ error: "not_found" }, 404);
    if (!env.LEARNER_PROGRESS) return json({ error: "unavailable" }, 503);
    if (!["GET", "PUT", "DELETE"].includes(request.method)) return json({ error: "method" }, 405, { Allow: "GET, PUT, DELETE" });
    const origin = request.headers.get("Origin");
    if (origin && origin !== url.origin) return json({ error: "origin" }, 403);
    const match = tokenPattern.exec(request.headers.get("Authorization") || "");
    if (!match) return json({ error: "code_required" }, 401);
    if (request.method === "PUT" && !/^application\/json(?:\s*;|$)/i.test(request.headers.get("Content-Type") || "")) {
      return json({ error: "content_type" }, 415);
    }
    try {
      return await env.LEARNER_PROGRESS.get(env.LEARNER_PROGRESS.idFromName(match[1])).fetch(request);
    } catch {
      return json({ error: "unavailable" }, 503);
    }
  }
};
