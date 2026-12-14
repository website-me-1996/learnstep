// Separate independently imported model dependencies, with hashed names for offline cache.
export function tutorRuntimeChunk(id){
 const file=id.replaceAll("\\","/").split("?")[0];
 if (/\/node_modules\/onnxruntime-(?:web|common)\//.test(file) && !/\.wasm$|\.mjs$/.test(file)) return "onnx";
 if (/\/node_modules\/@huggingface\/(?:jinja|tokenizers)\//.test(file)) return "tokenization";
}
export const tutorChunkPattern="assets/tutor-runtime-[name]-[hash].js";
