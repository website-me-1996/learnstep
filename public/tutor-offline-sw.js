// Staging-only runtime cache, deliberately does not cache navigation,
// accounts, lessons, API responses or learner content.
const cacheName="learnstep-tutor-runtime-v1";
self.addEventListener("install",event=>event.waitUntil(self.skipWaiting()));
self.addEventListener("activate",event=>event.waitUntil(self.clients.claim()));
function runtime(path){
 return path==="/local-tutor-worker.js"||/^\/assets\/ort-wasm-[a-zA-Z0-9._-]+\.(?:wasm|mjs|js)$/.test(path);
}
self.addEventListener("fetch",event=>{
 const url=new URL(event.request.url);
 if(event.request.method!=="GET"||url.origin!==self.location.origin||url.search||!runtime(url.pathname))return;
 event.respondWith((async()=>{
  let cache;
  try{cache=await caches.open(cacheName);}catch{return fetch(event.request);}
  const cached=await cache.match(event.request);
  if(cached&&url.pathname!=="/local-tutor-worker.js")return cached;
  try{
   const response=await fetch(event.request);
   if(response.ok&&!/text\/html/i.test(response.headers.get("content-type")||"")){
    try{await cache.put(event.request,response.clone());}catch{}
    return response;
   }
   return cached||response;
  }catch(error){if(cached)return cached;throw error;}
 })());
});
