import test from "node:test";
import assert from "node:assert/strict";
import {createModelDownloader} from "../model-resumable-download.js";
import {assetInfo,modelChunkBytes,stagingModelOrigin,publishedQwenBytes,publishedWeightRoot,publishedPartName,validPublishedManifest} from "../model-asset-paths.js";
function storage(){
 const map=new Map();
 return {async open(){return {async match(key){return map.get(key)?.clone();},async put(key,value){map.set(key,new Response(await value.arrayBuffer(),{headers:value.headers}));},async delete(key){map.delete(key);}};}};
}
test("interruption preserves complete ranges; retry and offline restart use saved bytes",async()=>{
 const total=modelChunkBytes+3,info=assetInfo("balanced","onnx/model_quantized.onnx"),cacheStorage=storage();
 const attempts=[];let interrupted=true,online=true;
 const fetcher=async(url,options)=>{
  assert.ok(online,"unexpected network");
  const start=Number(options.headers.Range.match(/\d+/)[0]);attempts.push(start);
  if(start&&interrupted)throw Error("disconnected");
  const end=Math.min(start+modelChunkBytes-1,total-1);
  return new Response(new Uint8Array(end-start+1).fill(start?9:7),{status:206,headers:{"Content-Range":"bytes "+start+"-"+end+"/"+total}});
 };
 let download=createModelDownloader({fetcher,cacheStorage,pause:async()=>{}});
 await assert.rejects(async()=>{const response=await download(info,"GET",stagingModelOrigin);await response.arrayBuffer();},/disconnected/);
 assert.deepEqual(attempts,[0,modelChunkBytes,modelChunkBytes,modelChunkBytes,modelChunkBytes]);
 interrupted=false;attempts.length=0;
 download=createModelDownloader({fetcher,cacheStorage,pause:async()=>{}});
 const bytes=new Uint8Array(await (await download(info,"GET",stagingModelOrigin)).arrayBuffer());
 assert.equal(bytes.length,total);assert.equal(bytes[0],7);assert.equal(bytes.at(-1),9);
 assert.deepEqual(attempts,[modelChunkBytes]);
 online=false;attempts.length=0;
 const offline=createModelDownloader({fetcher,cacheStorage,pause:async()=>{}});
 assert.deepEqual(new Uint8Array(await (await offline(info,"GET",stagingModelOrigin)).arrayBuffer()),bytes);
 assert.deepEqual(attempts,[]);
});
test("truncated range is retried, never stored as complete",async()=>{
 const info=assetInfo("light","onnx/model_quantized.onnx");let calls=0;
 const download=createModelDownloader({cacheStorage:storage(),pause:async()=>{},fetcher:async()=>{
  calls++;
  return new Response(new Uint8Array(calls===1?2:3),{status:206,headers:{"Content-Range":"bytes 0-2/3"}});
 }});
 assert.equal((await (await download(info,"GET",stagingModelOrigin)).arrayBuffer()).byteLength,3);
 assert.equal(calls,2);
});

test("published Qwen chunk validates digest and retries without using the Worker range route",async()=>{
 const info=assetInfo("balanced","onnx/model_quantized.onnx");
 const bytes=new Uint8Array(modelChunkBytes).fill(17);
 const hash=[...new Uint8Array(await crypto.subtle.digest("SHA-256",bytes))].map(x=>x.toString(16).padStart(2,"0")).join("");
 const manifest={version:1,revision:info.revision,bytes:publishedQwenBytes,chunkBytes:modelChunkBytes,sha256:"a".repeat(64),
  parts:Array.from({length:Math.ceil(publishedQwenBytes/modelChunkBytes)},(_,i)=>({name:publishedPartName(i),bytes:Math.min(modelChunkBytes,publishedQwenBytes-i*modelChunkBytes),sha256:hash}))};
 assert.ok(validPublishedManifest(manifest,info));
 assert.equal(validPublishedManifest({...manifest,revision:"wrong"},info),false);
 let calls=0;
 const download=createModelDownloader({cacheStorage:storage(),usePublishedWeights:true,pause:async()=>{},fetcher:async(url,options)=>{
  assert.ok(url.startsWith(stagingModelOrigin+publishedWeightRoot(info)));
  assert.equal(options.headers?.Range,undefined);
  if(url.endsWith("manifest.json"))return Response.json(manifest);
  assert.ok(url.endsWith("/part-000.bin"));
  calls++;
  return new Response(calls===1?new Uint8Array(modelChunkBytes):bytes);
 }});
 const result=await download(info,"HEAD",stagingModelOrigin);
 assert.equal(result.headers.get("Content-Length"),String(publishedQwenBytes));
 assert.equal(calls,2);
});

test("rejects HTML or malformed JSON metadata, retries, and retains validated offline copy",async()=>{
 const info=assetInfo("balanced","config.json"),cacheStorage=storage();let calls=0;
 const download=createModelDownloader({cacheStorage,pause:async()=>{},fetcher:async()=>{
  calls++;
  if(calls===1)return new Response("<html>SPA fallback</html>",{headers:{"Content-Type":"text/html"}});
  if(calls===2)return new Response("{bad json",{headers:{"Content-Type":"application/json"}});
  return Response.json({model_type:"qwen2"});
 }});
 assert.deepEqual(await (await download(info,"GET",stagingModelOrigin)).json(),{model_type:"qwen2"});
 assert.equal(calls,3);
 const offline=createModelDownloader({cacheStorage,fetcher:async()=>{throw Error("offline");}});
 assert.deepEqual(await (await offline(info,"GET",stagingModelOrigin)).json(),{model_type:"qwen2"});
});
test("balanced pinned static metadata bypasses proxy and survives offline",async()=>{
 const info=assetInfo("balanced","tokenizer_config.json"),cacheStorage=storage();let calls=0;
 const fetcher=async url=>{
  calls++;assert.equal(url,stagingModelOrigin+"/model-weights/balanced/"+info.revision+"/metadata/tokenizer_config.json");
  return Response.json({tokenizer_class:"Qwen2Tokenizer"});
 };
 const download=createModelDownloader({fetcher,cacheStorage,usePublishedWeights:true});
 assert.equal((await (await download(info,"GET",stagingModelOrigin)).json()).tokenizer_class,"Qwen2Tokenizer");
 const offline=createModelDownloader({cacheStorage,usePublishedWeights:true,fetcher:async()=>{throw Error("offline");}});
 assert.equal((await (await offline(info,"GET",stagingModelOrigin)).json()).tokenizer_class,"Qwen2Tokenizer");
 assert.equal(calls,1);
});

test("light model uses revision-bound static chunks and rejects invalid manifest sizes",async()=>{
 const info=assetInfo("light","onnx/model_quantized.onnx"),data=new Uint8Array(7).fill(3);
 const hash=[...new Uint8Array(await crypto.subtle.digest("SHA-256",data))].map(x=>x.toString(16).padStart(2,"0")).join("");
 const manifest={version:1,revision:info.revision,bytes:data.length,chunkBytes:modelChunkBytes,sha256:hash,parts:[{name:"part-000.bin",bytes:data.length,sha256:hash}]};
 assert.ok(validPublishedManifest(manifest,info));
 assert.equal(validPublishedManifest({...manifest,bytes:201*1024*1024},info),false);
 assert.equal(validPublishedManifest({...manifest,revision:"wrong"},info),false);
 const cacheStorage=storage();
 const download=createModelDownloader({cacheStorage,usePublishedWeights:true,fetcher:async(url,options)=>{
  assert.ok(url.startsWith(stagingModelOrigin+publishedWeightRoot(info)));assert.equal(options.headers?.Range,undefined);
  return url.endsWith("manifest.json")?Response.json(manifest):new Response(data);
 }});
 assert.deepEqual(new Uint8Array(await (await download(info,"GET",stagingModelOrigin)).arrayBuffer()),data);
 const offline=createModelDownloader({cacheStorage,usePublishedWeights:true,fetcher:async()=>{throw Error("offline");}});
 assert.deepEqual(new Uint8Array(await (await offline(info,"GET",stagingModelOrigin)).arrayBuffer()),data);
});

test("unreadable CacheStorage entries do not block tokenizer or weight downloads",async()=>{
 const cacheStorage={open:async()=>({match:async()=>{throw Error("cache_read");},put:async()=>{}})};
 const download=createModelDownloader({cacheStorage,fetcher:async url=>url.endsWith(".json")
  ?Response.json({ready:true})
  :new Response(Uint8Array.of(42),{status:206,headers:{"Content-Range":"bytes 0-0/1"}})});
 assert.deepEqual(await (await download(assetInfo("light","tokenizer.json"),"GET",stagingModelOrigin)).json(),{ready:true});
 assert.deepEqual(new Uint8Array(await (await download(assetInfo("light","onnx/model_quantized.onnx"),"GET",stagingModelOrigin)).arrayBuffer()),Uint8Array.of(42));
});
