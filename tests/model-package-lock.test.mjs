import test from "node:test";
import assert from "node:assert/strict";
import {lockedWeight,assertLockedManifest} from "../scripts/model-weight-lock.mjs";
import {retryDelay,requireHttp,retryPackage} from "../scripts/model-package-retry.mjs";
import {assetInfo} from "../model-asset-paths.js";
test("the verified immutable weight locks fail closed on changed revisions, sizes and digests",()=>{
 for(const profile of ["light","balanced"]){
  const info=assetInfo(profile,"onnx/model_quantized.onnx"),lock=lockedWeight(profile);
  assertLockedManifest(lock,info);
  assert.throws(()=>lockedWeight(profile,"f".repeat(40)));
  assert.throws(()=>assertLockedManifest({...lock,bytes:lock.bytes+1},info));
  assert.throws(()=>assertLockedManifest({...lock,sha256:"0".repeat(64)},info));
 }
 assert.throws(()=>lockedWeight("unknown"));
});
test("rate limits back off using Retry-After, while permanent HTTP failures stop",async()=>{
 assert.equal(retryDelay("45",0),45000);
 assert.equal(retryDelay("300",0),120000);
 assert.equal(retryDelay(null,2),20000);
 assert.equal(retryDelay("Thu, 01 Jan 1970 00:00:30 GMT",0,0),30000);
 const waits=[];let calls=0;
 const result=await retryPackage(async()=>{calls++;if(calls===1)requireHttp(new Response(null,{status:429,headers:{"Retry-After":"30"}}),"Hub");return "ok";},{delay:async ms=>waits.push(ms)});
 assert.equal(result,"ok");assert.deepEqual(waits,[30000]);assert.equal(calls,2);
 calls=0;
 await assert.rejects(retryPackage(async()=>{calls++;requireHttp(new Response(null,{status:404}),"Hub");},{delay:async()=>{throw Error("permanent failure must not retry");}}),/HTTP 404/);
 assert.equal(calls,1);
});
