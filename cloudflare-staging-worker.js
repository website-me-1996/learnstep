import worker,{LearnerProgress as BaseLearnerProgress} from "./sync-worker.js";
import {aiProbe,reserveProbe} from "./cloudflare-ai-probe.js";
import {cloudTutor,cloudTutorInternal} from "./cloudflare-cloud-tutor.js";
import {serveCloudflareWasm} from "./cloudflare-wasm-assets.js";
import {serveModelAsset} from "./cloudflare-model-assets.js";
// Reuse the existing class/migration, but the probe counter lives in a separate
// named object. External requests cannot reach the internal reservation route.
export class LearnerProgress extends BaseLearnerProgress {
 async fetch(request){
  const tutor=await cloudTutorInternal(request,this.storage);
  if(tutor)return tutor;
  const url=new URL(request.url);
  if(url.pathname==="/internal/ai-probe-reserve"){
   if(url.origin!=="https://internal.invalid"||url.search||request.method!=="POST")return new Response(null,{status:404});
   return new Response(null,{status:await reserveProbe(this.storage)?200:429,headers:{"Cache-Control":"no-store"}});
  }
  return super.fetch(request);
 }
}
export default {
  async fetch(request,env,ctx){
    if(new URL(request.url).pathname.startsWith('/internal/'))return new Response(null,{status:404,headers:{"Cache-Control":"no-store"}});
    if(new URL(request.url).pathname.startsWith('/api/ai-probe/'))return aiProbe(request,env);
    if(new URL(request.url).pathname.startsWith('/api/cloud-tutor/'))return cloudTutor(request,env);
    const model=await serveModelAsset(request);
    if(model)return model;
    const wasm=await serveCloudflareWasm(request,env.ASSETS);
    return wasm??worker.fetch(request,env,ctx);
  }
};
