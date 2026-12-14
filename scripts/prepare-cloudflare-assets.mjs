// Preserve Netlify's dist unchanged; stage a separate Workers asset directory.
import { cp, mkdir, readdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

export const limit = 25 * 1024 * 1024;
const partSize = 16 * 1024 * 1024;

export async function prepareCloudflareAssets(source, target) {
  if (resolve(source) === resolve(target)) throw new Error("Separate output required");
  await rm(target, { recursive: true, force: true });
  await mkdir(target, { recursive: true });
  await cp(source, target, { recursive: true });
  let split = 0;
  async function walk(folder) {
    for (const entry of await readdir(folder, { withFileTypes: true })) {
      const path = join(folder, entry.name);
      if (entry.isDirectory()) { await walk(path); continue; }
      const { size } = await stat(path);
      if (size <= limit) continue;
      if (folder !== join(target, "assets") || !/^ort-wasm-[A-Za-z0-9._-]+\.wasm$/.test(entry.name)) {
        throw new Error("Unsupported oversized Cloudflare asset: " + path);
      }
      const bytes = await readFile(path);
      const parts = [];
      for (let offset = 0; offset < bytes.length; offset += partSize) {
        const part = bytes.subarray(offset, offset + partSize);
        await writeFile(path + ".part" + parts.length, part, { flag: "wx" });
        parts.push(part.length);
      }
      await writeFile(path + ".parts.json", JSON.stringify({ size, parts }), { flag: "wx" });
      await rm(path);
      split++;
      console.log("Split Cloudflare asset:", entry.name, size, "bytes");
    }
  }
  await walk(target);
  console.log("Cloudflare asset staging complete:", split, "split files");
}
if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  await prepareCloudflareAssets("dist", "build/cloudflare-assets");
}
