import {tutorRuntimeChunk,tutorChunkPattern} from "./scripts/tutor-chunks.mjs";
import { defineConfig } from "vite";
import { readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { resolve } from "node:path";
import { transform } from "esbuild";
import {syncPublicCurriculum} from "./scripts/sync-public-curriculum.mjs";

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
    {name:"learnstep-canonical-curriculum",configResolved:async()=>{await syncPublicCurriculum();}},
    {
      name: "learnstep-agent-discovery-headers",
      configureServer: addDiscoveryHeaders,
      configurePreviewServer: addDiscoveryHeaders
    },
    versionClassicScripts(),
    {
      name:"learnstep-chunk-diagnostics",
      generateBundle(_,bundle){
        for(const item of Object.values(bundle))if(item.type==="chunk"&&Buffer.byteLength(item.code)>500000){
          const modules=Object.entries(item.modules).sort((a,b)=>b[1].renderedLength-a[1].renderedLength).slice(0,5).map(([id,m])=>({module:id.split("/").slice(-3).join("/"),bytes:m.renderedLength}));
          console.log("Large JS chunk",JSON.stringify({file:item.fileName,bytes:Buffer.byteLength(item.code),modules}));
        }
      }
    }
  ],
  // The SQLite dependency first appears in a lazily created worker.
  optimizeDeps: { include: ["sql.js"] },
  worker: { format: "es", rollupOptions:{output:{onlyExplicitManualChunks:true,manualChunks:tutorRuntimeChunk,chunkFileNames:tutorChunkPattern}} },
  build: {
    rollupOptions: {
      output: {
        // Keep existing C# behavior and isolate the largest independent data/editor modules.
        // Explicit ownership avoids dragging shared dependencies into a feature's chunk.
        onlyExplicitManualChunks: true,
        manualChunks(id) {
          const file=id.replaceAll("\\","/").split("?")[0];
          const name=file.split("/").at(-1);
          if (/\/node_modules\/@codemirror\/(?:lang-[^/]+|legacy-modes)\//.test(file) || /\/node_modules\/@lezer\/(?:css|html|javascript)\//.test(file)) return "editor-languages";
          if (/\/node_modules\/(?:@codemirror\/|@lezer\/|codemirror\/)/.test(file)) return "editor-core";
          if (name==="database-lesson-cases.js") return "database-lesson-cases";
          const practice=/^practice-(?:expanded-)?(web|sql|csharp|combined|angular)-(?:content|variants)\.js$/.exec(name) ||
            /^practice-expanded-(web|sql|csharp|combined|angular)\.js$/.exec(name);
          if(practice) return "practice-data-"+practice[1];
          if (file.includes("csharp-") || file.includes("csharp_") || file.includes("csharp")) return "csharp";
        }
      }
    }
  },
  server: { headers: isolationHeaders },
  preview: { headers: isolationHeaders }
});
