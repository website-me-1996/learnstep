// Fetch immutable public artifacts using the independently verified weight lock.
// Verify every byte before publishing small static files, never Git blobs.
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {mkdir,rm,readFile,writeFile,cp,rename} from "node:fs/promises";
import {join} from "node:path";
import {assetInfo,modelChunkBytes,publishedQwenBytes,publishedPartName,publishedWeightRoot,validPublishedManifest,publishedMetadataFiles} from "../model-asset-paths.js";
import {lockedWeight,assertLockedManifest} from "./model-weight-lock.mjs";
import {retryPackage,requireHttp,hubBuildHeaders} from "./model-package-retry.mjs";
// At most two rate-limit waits across the entire build, including metadata.
const rateBudget={remaining:2};
for(const profile of ["balanced","light"]){
const info=assetInfo(profile,"onnx/model_quantized.onnx");
const dest=join("build/cloudflare-angular",publishedWeightRoot(info).slice(1));
const cache=join("build/model-weight-cache",info.revision);
const tmp=cache+".partial";
const hash=b=>createHash("sha256").update(b).digest("hex");
const retry=fn=>retryPackage(fn,{profile,rateBudget});
const locked=lockedWeight(profile,info.revision);
const metadata=locked.sha256,expectedBytes=locked.bytes;
async function verify(dir){
 const manifest=JSON.parse(await readFile(join(dir,"manifest.json"),"utf8"));
 assert.ok(validPublishedManifest(manifest,info));
 assertLockedManifest(manifest,info);
 const whole=createHash("sha256");
 for(const part of manifest.parts){
  const bytes=await readFile(join(dir,part.name));
  assert.equal(bytes.length,part.bytes);
  assert.equal(hash(bytes),part.sha256);
  whole.update(bytes);
 }
 assert.equal(whole.digest("hex"),metadata,"Original model weights SHA-256 mismatch");
 return manifest;
}
let manifest;
try{manifest=await verify(cache);console.log("Reusing verified build cache",manifest.sha256);}catch{
 await retry(async()=>{
  await rm(tmp,{recursive:true,force:true});await mkdir(tmp,{recursive:true});
  const response=await fetch(info.url,{redirect:"follow",headers:hubBuildHeaders(info.url),signal:AbortSignal.timeout(300000)});
  requireHttp(response,"Pinned weight download");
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
   assert.ok(total<=expectedBytes,"Oversized model artifact");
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
  assert.equal(sha256,metadata,"Upstream model SHA-256 differs");
  await writeFile(join(tmp,"manifest.json"),JSON.stringify({version:1,revision:info.revision,bytes:total,chunkBytes:modelChunkBytes,sha256,parts}));
  manifest=await verify(tmp);
  await rm(cache,{recursive:true,force:true});await rename(tmp,cache);
 });
}
await rm(dest,{recursive:true,force:true});await mkdir(dest,{recursive:true});
await cp(cache,dest,{recursive:true});
await verify(dest);
console.log("Verified locked model static package",JSON.stringify({profile,revision:info.revision,bytes:manifest.bytes,sha256:manifest.sha256,parts:manifest.parts.length}));

// Stage the small pinned JSON files beside the verified weight chunks.
// A missing generation_config is optional for Transformers; the other files are required.
await mkdir(join(dest,"metadata"),{recursive:true});
for(const file of publishedMetadataFiles){
 const entry=assetInfo(profile,file);
 await retry(async()=>{
  const response=await fetch(entry.url,{headers:hubBuildHeaders(entry.url),redirect:"follow",signal:AbortSignal.timeout(30000)});
  if(file==="generation_config.json"&&response.status===404)return;
  requireHttp(response,"Pinned model metadata "+file);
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
