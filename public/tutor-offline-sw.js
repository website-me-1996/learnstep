// Staging-only runtime cache. Never cache navigation, accounts or learner data.
const cacheName="learnstep-tutor-runtime-v1";
self.addEventListener("install",event=>event.waitUntil(self.skipWaiting()));
self.addEventListener("activate",event=>event.waitUntil(self.clients.claim()));
function runtime(path){
 return path==="/local-tutor-worker.js"||/^\/assets\/tutor-runtime-[a-zA-Z0-9_-]+\.js$/.test(path)||/^\/assets\/ort-wasm-[a-zA-Z0-9._-]+\.(?:wasm|mjs|js)$/.test(path);
}
// Reassemble published WASM in the browser rather than streaming one 28 MB
// Worker response through a fragile transport. Only allow known runtime paths.
async function packedRuntime(request,path){
 if(!/^\/assets\/ort-wasm-simd-threaded\.(?:jsep|asyncify)-[\w-]+\.wasm$/.test(path))return null;
 const url=new URL(request.url),name=path.split("/").at(-1);
 async function get(suffix,read){
  let last;
  for(let i=0;i<3;i++){
   const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),30000);
   try{
    const response=await fetch(url.href+suffix,{credentials:"omit",cache:"no-store",signal:controller.signal});
    return await read(response);
   }catch(error){last=error;}finally{clearTimeout(timer);}
   if(i<2)await new Promise(resolve=>setTimeout(resolve,400*(i+1)));
  }
  throw last;
 }
 const manifest=await get(".parts.json",async response=>{
  if(response.status===404||response.ok&&/text\/html/i.test(response.headers.get("content-type")||"")){await response.body?.cancel();return null;}
  if(!response.ok)throw Error("wasm_manifest_http");
  const value=await response.json();
  if(value?.version!==1||!Number.isSafeInteger(value.bytes)||value.bytes<=25*1024*1024||value.bytes>64*1024*1024||
     !/^[a-f0-9]{64}$/.test(value.sha256)||!Array.isArray(value.parts)||value.parts.length<2||value.parts.length>8||
     !value.parts.every((p,i)=>p.name===name+".part-"+i&&Number.isSafeInteger(p.bytes)&&p.bytes>0&&p.bytes<=12*1024*1024)||
     value.parts.reduce((n,p)=>n+p.bytes,0)!==value.bytes)throw Error("wasm_manifest_invalid");
  return value;
 });
 if(!manifest)return null;
 const bytes=new Uint8Array(manifest.bytes);let offset=0;
 for(let i=0;i<manifest.parts.length;i++){
  const part=manifest.parts[i];
  const data=await get(".part-"+i,async response=>{
   if(!response.ok||/text\/html|application\/json/i.test(response.headers.get("content-type")||""))throw Error("wasm_part_http");
   const value=new Uint8Array(await response.arrayBuffer());
   if(value.byteLength!==part.bytes)throw Error("wasm_part_length");
   return value;
  });
  bytes.set(data,offset);offset+=data.byteLength;
 }
 const digest=[...new Uint8Array(await crypto.subtle.digest("SHA-256",bytes))].map(v=>v.toString(16).padStart(2,"0")).join("");
 if(digest!==manifest.sha256||new DataView(bytes.buffer).getUint32(0)!==0x0061736d)throw Error("wasm_integrity");
 return new Response(bytes,{headers:{"Content-Type":"application/wasm","Content-Length":String(bytes.byteLength),"Cache-Control":"public, max-age=31536000, immutable"}});
}
async function loadRuntime(request,path){
 // A transport failure can occur after headers arrive. Validate complete WASM
 // bytes before handing them to ONNX or caching an incomplete download.
 const wasm=path.endsWith(".wasm");
 if(wasm){
  const packed=await packedRuntime(request,path);
  if(packed)return packed;
 }
 for(let attempt=0;attempt<3;attempt++){
  try{
   const response=await fetch(request);
   if([408,429,500,502,503,504].includes(response.status)){await response.body?.cancel();throw Error("runtime_http_"+response.status);}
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
  let cached;
  try{cached=await cache.match(event.request);}catch{/* A read failure is a cache miss. */}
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
