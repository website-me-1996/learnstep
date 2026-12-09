import { defineConfig } from "vite";
import { readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { resolve } from "node:path";
import { transform } from "esbuild";

const classicScripts = ["lessons-data.js", "angular-course-data.js", "learner-profiles.js", "smart-code-coach.js", "app.js", "content-protection.js"];

const isolationHeaders = {
  "Cross-Origin-Embedder-Policy": "credentialless",
  "Cross-Origin-Opener-Policy": "same-origin",
  "X-Robots-Tag": "noai, noimageai"
};

const discoveryPaths = new Set(["/agent-manifest.json", "/learnstep.network.json", "/links.json"]);
function addDiscoveryHeaders(server) {
  server.middlewares.use((request, response, next) => {
    if (discoveryPaths.has(request.url?.split("?")[0])) {
      response.setHeader("Access-Control-Allow-Origin", "*");
      response.setHeader("Cache-Control", "public, max-age=300, must-revalidate");
    }
    next();
  });
}

function versionClassicScripts() {
  const assets = new Map();
  return {
    name: "learnstep-versioned-classic-scripts",
    apply: "build",
    async buildStart() {
      assets.clear();
      await Promise.all(classicScripts.map(async name => {
        const raw = await readFile(resolve(name), "utf8");
        const { code } = await transform(raw, { minify: true, charset: "utf8", legalComments: "none" });
        const hash = createHash("sha256").update(code).digest("hex").slice(0, 16);
        const fileName = `assets/${name.slice(0, -3)}-${hash}.js`;
        this.emitFile({ type: "asset", fileName, source: code });
        assets.set(name, fileName);
      }));
    },
    transformIndexHtml: {
      order: "pre",
      handler(html) {
        for (const [name, asset] of assets) {
          html = html.replace(`src="${name}"`, `vite-ignore src="/${asset}"`);
        }
        return html;
      }
    }
  };
}

export default defineConfig({
  plugins: [
    {
      name: "learnstep-agent-discovery-headers",
      configureServer: addDiscoveryHeaders,
      configurePreviewServer: addDiscoveryHeaders
    },
    versionClassicScripts()
  ],
  // The SQLite dependency first appears in a lazily created worker.
  optimizeDeps: { include: ["sql.js"] },
  worker: { format: "es" },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes("csharp-") || id.includes("csharp_") || id.includes("csharp")) {
            return "csharp";
          }
        }
      }
    }
  },
  server: { headers: isolationHeaders },
  preview: { headers: isolationHeaders }
});
