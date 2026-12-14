import worker,{LearnerProgress} from "./sync-worker.js";
import {serveCloudflareWasm} from "./cloudflare-wasm-assets.js";
export {LearnerProgress};
export default {
  async fetch(request,env,ctx){
    const wasm=await serveCloudflareWasm(request,env.ASSETS);
    return wasm??worker.fetch(request,env,ctx);
  }
};
