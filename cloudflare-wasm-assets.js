// Stream the original WASM bytes from small same-origin assets. This helper
// handles only fingerprinted ONNX runtime binaries; other requests are unchanged.
const allowed=/^\/assets\/(ort-wasm-simd-threaded\.(?:jsep|asyncify)-[\w-]+\.wasm)$/;
const maxPart=12*1024*1024;
function unavailable(){return new Response("Runtime asset unavailable",{status:503,headers:{"Cache-Control":"no-store"}});}
export async function serveCloudflareWasm(request,assets){
  const url=new URL(request.url),match=allowed.exec(url.pathname);
  if(!match||!["GET","HEAD"].includes(request.method))return null;
  const name=match[1];
  const asset=(suffix)=>assets.fetch(new Request(new URL("/assets/"+name+suffix,url.origin)));
  try{
    const manifestResponse=await asset(".parts.json");
    if(!manifestResponse.ok||!manifestResponse.headers.get("content-type")?.includes("application/json"))return null;
    const manifest=await manifestResponse.json();
    if(manifest.version!==1||!Number.isSafeInteger(manifest.bytes)||manifest.bytes<=25*1024*1024||
       !/^[a-f0-9]{64}$/.test(manifest.sha256)||!Array.isArray(manifest.parts)||manifest.parts.length<2||manifest.parts.length>8||
       !manifest.parts.every((p,i)=>p.name===name+".part-"+i&&Number.isSafeInteger(p.bytes)&&p.bytes>0&&p.bytes<=maxPart)||
       manifest.parts.reduce((n,p)=>n+p.bytes,0)!==manifest.bytes)return unavailable();
    // Fetch all part headers before committing a successful response; stream
    // rather than buffering the entire runtime in the Worker.
    const parts=await Promise.all(manifest.parts.map((_,i)=>asset(".part-"+i)));
    if(parts.some((part,i)=>!part.ok||!part.body||Number(part.headers.get("content-length"))!==manifest.parts[i].bytes)){
      for(const part of parts)await part.body?.cancel().catch(()=>{});
      return unavailable();
    }
    const headers={"Content-Type":"application/wasm","Content-Length":String(manifest.bytes),
      "Cache-Control":"public, max-age=31536000, immutable","Cross-Origin-Resource-Policy":"same-origin",
      "X-Content-Type-Options":"nosniff","ETag":'"'+manifest.sha256+'"'};
    if(request.method==="HEAD"){for(const part of parts)await part.body.cancel();return new Response(null,{headers});}
    let index=0,reader=null;
    const stream=new ReadableStream({
      async pull(controller){
        try{
          while(index<parts.length){
            reader??=parts[index].body.getReader();
            const chunk=await reader.read();
            if(!chunk.done){controller.enqueue(chunk.value);return;}
            reader.releaseLock();reader=null;index++;
          }
          controller.close();
        }catch(error){controller.error(error);}
      },
      async cancel(reason){if(reader)await reader.cancel(reason);for(let i=index+(reader?1:0);i<parts.length;i++)await parts[i].body.cancel(reason);}
    });
    return new Response(stream,{headers});
  }catch{return unavailable();}
}
