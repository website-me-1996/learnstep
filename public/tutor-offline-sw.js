// Staging-only runtime cache. Never cache navigation, accounts or learner data.
const cacheName="learnstep-tutor-runtime-v1";
self.addEventListener("install",event=>event.waitUntil(self.skipWaiting()));
self.addEventListener("activate",event=>event.waitUntil(self.clients.claim()));
function runtime(path){
 return path==="/local-tutor-worker.js"||/^\/assets\/tutor-runtime-[a-zA-Z0-9_-]+\.js$/.test(path)||/^\/assets\/ort-wasm-[a-zA-Z0-9._-]+\.(?:wasm|mjs|js)$/.test(path);
}
async function loadRuntime(request,path){
 // A transport failure can occur after headers arrive. Validate complete WASM
 // bytes before handing them to ONNX or caching an incomplete download.
 const wasm=path.endsWith(".wasm");
 for(let attempt=0;attempt<3;attempt++){
  try{
   const response=await fetch(request);
   if(!response.ok || /text\/html/i.test(response.headers.get("content-type")||""))return response;
   if(!wasm)return response;
   const bytes=await response.arrayBuffer(),view=new DataView(bytes);
   const declared=response.headers.get("content-length"),encoding=response.headers.get("content-encoding");
   if(bytes.byteLength<8||view.getUint32(0)!==0x0061736d||
     (declared!==null&&(!encoding||encoding==="identity")&&Number(declared)!==bytes.byteLength))throw Error("incomplete runtime");
   const headers=new Headers(response.headers);
   headers.delete("content-encoding");headers.set("content-length",String(bytes.byteLength));
   return new Response(bytes,{status:response.status,headers});
  }catch(error){
   if(attempt===2)throw error;
   await new Promise(resolve=>setTimeout(resolve,250*(attempt+1)));
  }
 }
}
self.addEventListener("fetch",event=>{
 const url=new URL(event.request.url);
 if(event.request.method!=="GET"||url.origin!==self.location.origin||url.search||!runtime(url.pathname))return;
 event.respondWith((async()=>{
  let cache;
  try{cache=await caches.open(cacheName);}catch{return loadRuntime(event.request,url.pathname);}
  const cached=await cache.match(event.request);
  if(cached&&url.pathname!=="/local-tutor-worker.js")return cached;
  try{
   const response=await loadRuntime(event.request,url.pathname);
   if(response.ok&&!/text\/html/i.test(response.headers.get("content-type")||"")){
    try{await cache.put(event.request,response.clone());}catch{}
    return response;
   }
   return cached||response;
  }catch(error){if(cached)return cached;throw error;}
 })());
});
