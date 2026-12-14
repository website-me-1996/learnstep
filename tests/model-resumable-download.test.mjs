import test from "node:test";
import assert from "node:assert/strict";
import {createModelDownloader} from "../model-resumable-download.js";
import {assetInfo,modelChunkBytes,stagingModelOrigin} from "../model-asset-paths.js";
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
