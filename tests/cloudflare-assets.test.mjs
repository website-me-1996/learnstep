import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, writeFile, readFile, rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { prepareCloudflareAssets, limit } from "../scripts/prepare-cloudflare-assets.mjs";
import { serveSplitWasm } from "../cloudflare-wasm-assets.js";

test("oversized ONNX WASM is staged and restored byte-for-byte without altering dist", async () => {
  const root = await mkdtemp(join(tmpdir(), "learnstep-cf-"));
  try {
    const source = join(root, "dist"), target = join(root, "staged");
    const name = "ort-wasm-simd-threaded.jsep-test.wasm";
    await mkdir(join(source, "assets"), { recursive: true });
    const original = Buffer.alloc(limit + 123, 17);
    original[original.length - 1] = 42;
    await writeFile(join(source, "assets", name), original);
    await writeFile(join(source, "index.html"), "<html>test</html>");
    await prepareCloudflareAssets(source, target);
    assert.equal((await stat(join(source, "assets", name))).size, original.length);
    await assert.rejects(stat(join(target, "assets", name)), { code: "ENOENT" });
    const assets = { async fetch(request) {
      const path = new URL(request.url).pathname;
      try {
        const bytes = await readFile(join(target, path));
        assert.ok(bytes.length <= limit);
        return new Response(bytes, { headers: { "Content-Type": path.endsWith(".json") ? "application/json" : "application/octet-stream" } });
      } catch (error) {
        if (error.code !== "ENOENT") throw error;
        return new Response("<html>fallback</html>", { headers: { "Content-Type": "text/html" } });
      }
    }};
    const url = "https://example.test/assets/" + name;
    const result = await serveSplitWasm(new Request(url), assets);
    assert.equal(result.headers.get("Content-Type"), "application/wasm");
    assert.deepEqual(Buffer.from(await result.arrayBuffer()), original);
    assert.equal(await serveSplitWasm(new Request("https://example.test/api/progress/v1/status"), assets), null);
    await rm(join(target, "assets", name + ".part1"));
    const broken = await serveSplitWasm(new Request(url), assets);
    await assert.rejects(broken.arrayBuffer());
  } finally { await rm(root, { recursive: true, force: true }); }
});
