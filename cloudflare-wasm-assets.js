// Serve the exact original ONNX WASM bytes from bounded same-origin chunks.
// Static asset bindings may omit Content-Length or return a compressed body.
// Never infer missing length as zero; count the actual decoded bytes instead.
const allowed=/^\/assets\/(ort-wasm-simd-threaded\.(?:jsep|asyncify)-[\w-]+\.wasm)$/;
const maxPart=12*1024*1024;
const version="2";
const versionHeader={"X-Learnstep-Wasm-Version":version};
function unavailable(reason){
  console.warn("learnstep_wasm",reason);
  return new Response("Runtime asset unavailable",{status:503,headers:{"Cache-Control":"no-store","X-Learnstep-Wasm-Error":reason,...versionHeader}});
}
async function discard(response){try{await response.body?.cancel();}catch{}}
export async function serveCloudflareWasm(request,assets){
  const url=new URL(request.url),match=allowed.exec(url.pathname);
  if(!match||!["GET","HEAD"].includes(request.method))return null;
  const name=match[1];
  const asset=(suffix)=>assets.fetch(new Request(new URL("/assets/"+name+suffix,url.origin),{headers:{"Accept-Encoding":"identity"}}));
  let parts=[];
  try{
    const manifestResponse=await asset(".parts.json");
    if(!manifestResponse.ok||!manifestResponse.headers.get("content-type")?.includes("application/json")){
      await discard(manifestResponse);return null;
    }
    const manifest=await manifestResponse.json();
    if(manifest.version!==1||!Number.isSafeInteger(manifest.bytes)||manifest.bytes<=25*1024*1024||
       !/^[a-f0-9]{64}$/.test(manifest.sha256)||!Array.isArray(manifest.parts)||manifest.parts.length<2||manifest.parts.length>8||
       !manifest.parts.every((p,i)=>p.name===name+".part-"+i&&Number.isSafeInteger(p.bytes)&&p.bytes>0&&p.bytes<=maxPart)||
       manifest.parts.reduce((n,p)=>n+p.bytes,0)!==manifest.bytes)return unavailable("manifest_invalid");
    // Validate response status and reject HTML SPA fallbacks before emitting
    // the full runtime. Length headers are advisory when decoding is needed.
    for(let i=0;i<manifest.parts.length;i++){
      const part=await asset(".part-"+i);
      parts.push(part);
      if(part.status!==200||!part.body||/text\/html|application\/json/i.test(part.headers.get("content-type")||"")){
        await Promise.all(parts.map(discard));return unavailable("part_response_"+i);
      }
      const declared=part.headers.get("content-length"),encoding=part.headers.get("content-encoding");
      if(declared!==null&&(!encoding||encoding==="identity")&&Number(declared)!==manifest.parts[i].bytes){
        await Promise.all(parts.map(discard));return unavailable("part_length_"+i);
      }
    }
    const headers={"Content-Type":"application/wasm","Content-Length":String(manifest.bytes),
      "Cache-Control":"public, max-age=31536000, immutable","Cross-Origin-Resource-Policy":"same-origin",
      "X-Content-Type-Options":"nosniff","ETag":'"'+manifest.sha256+'"',...versionHeader};
    if(request.method==="HEAD"){
      await Promise.all(parts.map(discard));return new Response(null,{headers});
    }
    let index=0,reader=null,count=0;
    const cleanup=async reason=>{
      if(reader){try{await reader.cancel(reason);}catch{}try{reader.releaseLock();}catch{}reader=null;}
      await Promise.all(parts.slice(index).map(discard));
    };
    const stream=new ReadableStream({
      async pull(controller){
        try{
          while(index<parts.length){
            reader??=parts[index].body.getReader();
            const chunk=await reader.read();
            if(!chunk.done){
              count+=chunk.value.byteLength;
              if(count>manifest.parts[index].bytes)throw Error("part_size");
              controller.enqueue(chunk.value);return;
            }
            if(count!==manifest.parts[index].bytes)throw Error("part_size");
            reader.releaseLock();reader=null;index++;count=0;
          }
          controller.close();
        }catch(error){
          console.warn("learnstep_wasm","part_stream_invalid_"+index);
          controller.error(error);
          await cleanup(error);
        }
      },
      async cancel(reason){await cleanup(reason);}
    });
    // Workers ignores a manual Content-Length on an arbitrary stream.
    // FixedLengthStream enforces the total without buffering a 28 MiB binary.
    if(typeof FixedLengthStream!=="undefined"){
      const fixed=new FixedLengthStream(manifest.bytes);
      void stream.pipeTo(fixed.writable).catch(()=>{});
      return new Response(fixed.readable,{headers});
    }
    return new Response(stream,{headers});
  }catch{
    await Promise.all(parts.map(discard));return unavailable("asset_fetch");
  }
}
