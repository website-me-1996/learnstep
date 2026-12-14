// Reconstruct a content-hashed ONNX WASM asset from same-version static parts.
// Do not touch other static assets or progress routes.
const maxPart = 16 * 1024 * 1024;
const pattern = /^\/assets\/ort-wasm-[A-Za-z0-9._-]+\.wasm$/;
export async function serveSplitWasm(request, assets) {
  const url = new URL(request.url);
  if (!pattern.test(url.pathname)) return null;
  if (!["GET", "HEAD"].includes(request.method)) return new Response(null, { status: 405, headers: { Allow: "GET, HEAD" } });
  const fetchPart = suffix => {
    const part = new URL(url.origin + url.pathname + suffix);
    return assets.fetch(new Request(part, { headers: { "Accept-Encoding": "identity" } }));
  };
  const unavailable = () => new Response("WASM asset unavailable", { status: 502, headers: { "Cache-Control": "no-store" } });
  const manifest = await fetchPart(".parts.json");
  if (!manifest.ok || !(manifest.headers.get("Content-Type") || "").includes("application/json")) {
    await manifest.body?.cancel();
    return assets.fetch(request);
  }
  let meta;
  try { meta = await manifest.json(); } catch { return unavailable(); }
  if (!meta || !Array.isArray(meta.parts) || meta.parts.length < 2 || meta.parts.length > 64 ||
      !meta.parts.every(n => Number.isSafeInteger(n) && n > 0 && n <= maxPart) ||
      meta.parts.reduce((sum, n) => sum + n, 0) !== meta.size) return unavailable();
  const headers = {
    "Content-Type": "application/wasm",
    "Cache-Control": "public, max-age=31536000, immutable",
    "Cross-Origin-Resource-Policy": "same-origin",
    "X-Content-Type-Options": "nosniff"
  };
  if (request.method === "HEAD") return new Response(null, { headers });
  let reader, index = 0, seen = 0;
  return new Response(new ReadableStream({
    async pull(controller) {
      try {
        while (index < meta.parts.length) {
          if (!reader) {
            const part = await fetchPart(".part" + index);
            if (!part.ok || !part.body || (part.headers.get("Content-Type") || "").includes("text/html")) {
              await part.body?.cancel();
              throw new Error("Missing WASM part");
            }
            reader = part.body.getReader();
            seen = 0;
          }
          const { done, value } = await reader.read();
          if (!done) {
            seen += value.byteLength;
            if (seen > meta.parts[index]) throw new Error("Oversized WASM part");
            controller.enqueue(value);
            return;
          }
          reader.releaseLock();
          reader = undefined;
          if (seen !== meta.parts[index]) throw new Error("Truncated WASM part");
          index++;
        }
        controller.close();
      } catch (error) {
        await reader?.cancel().catch(() => {});
        controller.error(error);
      }
    },
    cancel(reason) { return reader?.cancel(reason); }
  }), { headers });
}
