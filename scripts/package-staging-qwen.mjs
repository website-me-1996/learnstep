// Staging only. Fetch the immutable public artifact at build time, verify
// against the Hub's LFS digest and publish small static files, never Git blobs.
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {mkdir,rm,readFile,writeFile,cp,rename} from "node:fs/promises";
import {join} from "node:path";
import {assetInfo,modelChunkBytes,publishedQwenBytes,publishedPartName,publishedWeightRoot,validPublishedManifest,publishedMetadataFiles} from "../model-asset-paths.js";
import {tutorModels} from "../tutor-models.js";
for(const profile of ["balanced","light"]){
const info=assetInfo(profile,"onnx/model_quantized.onnx");
const dest=join("build/cloudflare-angular",publishedWeightRoot(info).slice(1));
const cache=join("build/model-weight-cache",info.revision);
const tmp=cache+".partial";
const hash=b=>createHash("sha256").update(b).digest("hex");
const delay=ms=>new Promise(r=>setTimeout(r,ms));
async function retry(fn){
 let error;
 for(let i=0;i<3;i++){try{return await fn();}catch(e){error=e;console.warn("Qwen staging package retry",i+1,String(e).slice(0,180));if(i<2)await delay(2000*(i+1));}}
 throw error;
}
const treeUrl="https://huggingface.co/api/models/"+tutorModels[profile].repository+"/tree/"+info.revision+"/onnx";
const pinned=await retry(async()=>{
 const response=await fetch(treeUrl,{signal:AbortSignal.timeout(30000)});
 assert.equal(response.status,200,"Hub pinned revision tree");
 const tree=await response.json();
 const entry=tree.find(x=>x.path===info.file&&x.type==="file");
 assert.ok(entry&&Number.isSafeInteger(entry.size)&&(profile==="balanced"?entry.size===publishedQwenBytes:entry.size>0&&entry.size<=200*1024*1024),"Pinned model size differs");
 const digest=entry.lfs?.oid??entry.lfs?.sha256;
 assert.match(digest||"",/^[a-f0-9]{64}$/,"Missing Hub LFS SHA-256");
 return {digest,bytes:entry.size};
});
const metadata=pinned.digest,expectedBytes=pinned.bytes;
async function verify(dir){
 const manifest=JSON.parse(await readFile(join(dir,"manifest.json"),"utf8"));
 assert.ok(validPublishedManifest(manifest,info)&&manifest.sha256===metadata);
 const whole=createHash("sha256");
 for(const part of manifest.parts){
  const bytes=await readFile(join(dir,part.name));
  assert.equal(bytes.length,part.bytes);
  assert.equal(hash(bytes),part.sha256);
  whole.update(bytes);
 }
 assert.equal(whole.digest("hex"),metadata,"Original Qwen weights SHA-256 mismatch");
 return manifest;
}
let manifest;
try{manifest=await verify(cache);console.log("Reusing verified build cache",manifest.sha256);}catch{
 await retry(async()=>{
  await rm(tmp,{recursive:true,force:true});await mkdir(tmp,{recursive:true});
  const response=await fetch(info.url,{redirect:"follow",headers:{"Accept-Encoding":"identity"},signal:AbortSignal.timeout(300000)});
  assert.equal(response.status,200,"Pinned weight download");
  assert.ok(response.body);
  assert.ok(!/text\/html/i.test(response.headers.get("content-type")||""));
  const whole=createHash("sha256"),parts=[];
  let total=0,used=0,buffer=Buffer.alloc(modelChunkBytes);
  const flush=async()=>{
   const bytes=buffer.subarray(0,used),name=publishedPartName(parts.length);
   await writeFile(join(tmp,name),bytes);
   parts.push({name,bytes:used,sha256:hash(bytes)});
   used=0;buffer=Buffer.alloc(modelChunkBytes);
  };
  for await(const incoming of response.body){
   total+=incoming.byteLength;
   assert.ok(total<=expectedBytes,"Oversized Qwen artifact");
   whole.update(incoming);
   for(let i=0;i<incoming.byteLength;){
    const n=Math.min(modelChunkBytes-used,incoming.byteLength-i);
    buffer.set(incoming.subarray(i,i+n),used);used+=n;i+=n;
    if(used===modelChunkBytes)await flush();
   }
  }
  if(used)await flush();
  assert.equal(total,expectedBytes);
  const sha256=whole.digest("hex");
  assert.equal(sha256,metadata,"Upstream Qwen SHA-256 differs");
  await writeFile(join(tmp,"manifest.json"),JSON.stringify({version:1,revision:info.revision,bytes:total,chunkBytes:modelChunkBytes,sha256,parts}));
  manifest=await verify(tmp);
  await rm(cache,{recursive:true,force:true});await rename(tmp,cache);
 });
}
await rm(dest,{recursive:true,force:true});await mkdir(dest,{recursive:true});
await cp(cache,dest,{recursive:true});
await verify(dest);
console.log("Verified Qwen static package",JSON.stringify({revision:info.revision,bytes:manifest.bytes,sha256:manifest.sha256,parts:manifest.parts.length}));

// Stage the small pinned JSON files beside the verified weight chunks.
// A missing generation_config is optional for Transformers; the other files are required.
await mkdir(join(dest,"metadata"),{recursive:true});
for(const file of publishedMetadataFiles){
 const entry=assetInfo(profile,file);
 await retry(async()=>{
  const response=await fetch(entry.url,{signal:AbortSignal.timeout(30000)});
  if(file==="generation_config.json"&&response.status===404)return;
  assert.equal(response.status,200,"Pinned Qwen metadata "+file);
  assert.ok(!/text\/html/i.test(response.headers.get("content-type")||""));
  const bytes=Buffer.from(await response.arrayBuffer());
  assert.ok(bytes.length>0&&bytes.length<=entry.limit);
  const value=JSON.parse(bytes.toString("utf8"));
  assert.ok(value&&typeof value==="object"&&!Array.isArray(value));
  await writeFile(join(dest,"metadata",file),bytes);
 });
}
console.log("Verified pinned model metadata package",profile);
}
