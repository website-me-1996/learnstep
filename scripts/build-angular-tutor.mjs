// Angular's JS compatibility bridge resolves this worker beside its lazy chunk.
// Use the existing worker's Vite URL imports for the matching ORT loader and WASM.
import { build } from "vite";

await build({
  configFile: false,
  publicDir: false,
  base: "./",
  build: {
    outDir: "build/angular-tutor",
    emptyOutDir: true,
    assetsInlineLimit: 0,
    rollupOptions: {
      input: "local-tutor-worker.js",
      output: { format: "es", entryFileNames: "local-tutor-worker.js" }
    }
  }
});
