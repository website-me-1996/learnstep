import {modelAssetPrefix,routeAsset,stagingModelOrigin} from "./model-asset-paths.js";
const redirects=new Set([301,302,303,307,308]);
function result(reason,status){return new Response(reason,{status,headers:{"Cache-Control":"no-store","X-Learnstep-Model-Assets":"1","X-Content-Type-Options":"nosniff"}});}
function allowedDestination(url){
 return url.protocol==="https:"&&!url.username&&!url.password&&!url.port&&
  (url.hostname==="huggingface.co"||url.hostname.endsWith(".huggingface.co")||url.hostname==="hf.co"||url.hostname.endsWith(".hf.co"));
}
async function discard(response){try{await response.body?.cancel();}catch{}}
export async function serveModelAsset(request,fetcher=fetch){
 const url=new URL(request.url);
 if(!url.pathname.startsWith(modelAssetPrefix))return null;
 // Staging only, no arbitrary proxy URL, cookies, tokens, query or user content.
 if(url.origin!==stagingModelOrigin)return result("not_found",404);
 if(!["GET","HEAD"].includes(request.method))return result("method",405);
 if(request.headers.get("Sec-Fetch-Site")==="cross-site")return result("site",403);
 const info=routeAsset(url);if(!info)return result("not_found",404);
 let destination=new URL(info.url);
 try{
  for(let i=0;i<6;i++){
   if(!allowedDestination(destination))return result("redirect_host",502);
   const upstream=await fetcher(destination.href,{method:request.method,redirect:"manual",
      headers:{"Accept-Encoding":"identity"},signal:request.signal});
   if(redirects.has(upstream.status)){
    const location=upstream.headers.get("Location");await discard(upstream);
    if(!location)return result("redirect_missing",502);
    destination=new URL(location,destination);continue;
   }
   if(upstream.status!==200){await discard(upstream);return result("upstream_"+upstream.status,upstream.status===404?404:502);}
   const type=upstream.headers.get("Content-Type")||"";
   const length=upstream.headers.get("Content-Length");
   const encoding=upstream.headers.get("Content-Encoding");
   const declared=length!==null&&(!encoding||encoding==="identity")?Number(length):null;
   if(/text\/html/i.test(type)||declared!==null&&(!Number.isSafeInteger(declared)||declared<=0||declared>info.limit)){
    await discard(upstream);return result("invalid_asset",502);
   }
   const headers={"Content-Type":info.binary?"application/octet-stream":info.file.endsWith(".json")?"application/json":"text/plain; charset=utf-8",
     "Cache-Control":"public, max-age=31536000, immutable","Cross-Origin-Resource-Policy":"same-origin",
     "X-Learnstep-Model-Assets":"1","X-Content-Type-Options":"nosniff"};
   if(declared!==null)headers["Content-Length"]=String(declared);
   if(request.method==="HEAD"){await discard(upstream);return new Response(null,{headers});}
   if(!upstream.body)return result("empty_asset",502);
   let bytes=0;
   const bounded=new TransformStream({transform(chunk,controller){
     bytes+=chunk.byteLength;
     if(bytes>info.limit||(declared!==null&&bytes>declared))throw Error("asset_limit");
     controller.enqueue(chunk);
   },flush(){if(!bytes||declared!==null&&bytes!==declared)throw Error("asset_length");}});
   const readable=upstream.body.pipeThrough(bounded);
   if(declared!==null&&typeof FixedLengthStream!=="undefined"){
     const fixed=new FixedLengthStream(declared);
     void readable.pipeTo(fixed.writable).catch(()=>{});
     return new Response(fixed.readable,{headers});
   }
   return new Response(readable,{headers});
  }
  return result("redirect_limit",502);
 }catch{return result("asset_network",502);}
}
