import worker,{LearnerProgress} from "./sync-worker.js";
import {serveCloudflareWasm} from "./cloudflare-wasm-assets.js";
import {serveModelAsset} from "./cloudflare-model-assets.js";
export {LearnerProgress};
export default {
  async fetch(request,env,ctx){
    const model=await serveModelAsset(request);
    if(model)return model;
    const wasm=await serveCloudflareWasm(request,env.ASSETS);
    return wasm??worker.fetch(request,env,ctx);
  }
};
