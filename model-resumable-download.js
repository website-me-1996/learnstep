import {modelChunkBytes} from "./model-asset-paths.js";
export const modelDownloadCache="learnstep-model-download-v2";
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
function rangeInfo(response,start,limit){
 const m=/^bytes (\d+)-(\d+)\/(\d+)$/.exec(response.headers.get("Content-Range")||"");
 if(!m)throw Error("range_missing");
 const total=Number(m[3]),end=Number(m[2]);
 if(!Number.isSafeInteger(total)||total<=start||total>limit||Number(m[1])!==start||
    end!==Math.min(start+modelChunkBytes-1,total-1))throw Error("range_invalid");
 return {total,size:end-start+1};
}
export function createModelDownloader({fetcher=fetch,cacheStorage=caches,pause=delay,timeoutMs=45000}={}){
 const inflight=new Map();
 let opened;
 const cache=()=>opened??=(async()=>{try{return await cacheStorage.open(modelDownloadCache);}catch{return null;}})();
 async function saved(key){try{return (await cache())?.match(key);}catch{return undefined;}}
 async function store(key,response){try{await (await cache())?.put(key,response);}catch{console.warn("learnstep_model_download","storage_unavailable");}}
 async function remove(key){try{await (await cache())?.delete(key);}catch{}}
 async function chunk(url,start,limit){
  const key=url+"?learnstep-local-chunk="+start; // synthetic CacheStorage key only
  if(inflight.has(key))return inflight.get(key);
  const job=(async()=>{
   const old=await saved(key);
   if(old){
    try{
     const details=rangeInfo(old,start,limit),data=new Uint8Array(await old.arrayBuffer());
     if(data.byteLength!==details.size)throw Error("cached_length");
     return {...details,data};
    }catch{await remove(key);}
   }
   let failure;
   for(let attempt=0;attempt<4;attempt++){
    const controller=new AbortController();
    const timer=setTimeout(()=>controller.abort(),timeoutMs);
    try{
     const response=await fetcher(url,{headers:{Range:"bytes="+start+"-"+(start+modelChunkBytes-1)},credentials:"omit",signal:controller.signal,cache:"no-store"});
     if(response.status!==206){await response.body?.cancel();throw Error("range_http_"+response.status);}
     const details=rangeInfo(response,start,limit),data=new Uint8Array(await response.arrayBuffer());
     if(data.byteLength!==details.size)throw Error("range_length");
     await store(key,new Response(data,{headers:{"Content-Range":response.headers.get("Content-Range"),"Content-Type":"application/octet-stream"}}));
     return {...details,data};
    }catch(error){
     failure=error;
     console.warn("learnstep_model_chunk_retry",start,attempt+1);
    }finally{clearTimeout(timer);}
    if(attempt<3)await pause(500*2**attempt);
   }
   throw failure??Error("range_failed");
  })();
  inflight.set(key,job);
  try{return await job;}finally{inflight.delete(key);}
 }
 async function weights(url,info,method){
  const first=await chunk(url,0,info.limit);
  const headers={"Content-Length":String(first.total),"Content-Type":"application/octet-stream"};
  if(method==="HEAD")return new Response(null,{headers});
  let offset=0,cancelled=false;
  const stream=new ReadableStream({async pull(controller){
   try{
    if(cancelled)return;
    const current=offset===0?first:await chunk(url,offset,info.limit);
    if(cancelled)return;
    if(current.total!==first.total)throw Error("range_total_changed");
    controller.enqueue(current.data);offset+=current.size;
    if(offset===first.total)controller.close();
   }catch(error){if(!cancelled)controller.error(error);}
  },cancel(){cancelled=true;}});
  return new Response(stream,{headers});
 }
 async function metadata(url,info,method){
  const old=await saved(url);
  if(old)return method==="HEAD"?new Response(null,{headers:old.headers}):old;
  let last;
  for(let attempt=0;attempt<3;attempt++){
   const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),timeoutMs);
   try{
    const response=await fetcher(url,{credentials:"omit",signal:controller.signal});
    if(response.status===404)return response;
    if(!response.ok){await response.body?.cancel();throw Error("metadata_http_"+response.status);}
    const data=await response.arrayBuffer();
    if(!data.byteLength||data.byteLength>info.limit)throw Error("metadata_length");
    const headers={"Content-Type":response.headers.get("Content-Type")||"application/json","Content-Length":String(data.byteLength)};
    await store(url,new Response(data,{headers}));
    return new Response(method==="HEAD"?null:data,{headers});
   }catch(error){last=error;}finally{clearTimeout(timer);}
   if(attempt<2)await pause(500*2**attempt);
  }
  throw last??Error("metadata_failed");
 }
 return async(info,method="GET",origin)=>{
  const url=origin+info.path;
  return info.binary?weights(url,info,method):metadata(url,info,method);
 };
}
