import test from "node:test";
import assert from "node:assert/strict";
import {lockedWeight,assertLockedManifest} from "../scripts/model-weight-lock.mjs";
import {retryDelay,requireHttp,retryPackage,rateLimitDelay,hubBuildHeaders} from "../scripts/model-package-retry.mjs";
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

test("429 without Retry-After waits a full window, with a shared bounded retry budget",async()=>{
 assert.equal(rateLimitDelay(null),305000);
 assert.equal(rateLimitDelay("300"),300000);
 assert.equal(rateLimitDelay("600"),null);
 assert.equal(rateLimitDelay("invalid"),305000);
 const waits=[],budget={remaining:1};let calls=0;
 await assert.rejects(retryPackage(async()=>{calls++;requireHttp(new Response(null,{status:429}),"Hub");},{rateBudget:budget,delay:async ms=>waits.push(ms)}),/HTTP 429/);
 assert.equal(calls,2);assert.deepEqual(waits,[305000]);assert.equal(budget.remaining,0);
 await assert.rejects(retryPackage(async()=>requireHttp(new Response(null,{status:429,headers:{"Retry-After":"600"}}),"Hub"),{delay:async()=>{throw Error("must not retry too early");}}),/HTTP 429/);
});
test("optional build-only Hub token is restricted to the exact HTTPS Hub origin",()=>{
 assert.deepEqual(hubBuildHeaders("https://huggingface.co/example",""),{"Accept-Encoding":"identity"});
 assert.deepEqual(hubBuildHeaders("https://huggingface.co/example","test-token"),{"Accept-Encoding":"identity",Authorization:"Bearer test-token"});
 for(const url of ["http://huggingface.co/example","https://huggingface.co.example.com/","https://user@huggingface.co/example"])assert.throws(()=>hubBuildHeaders(url,"test-token"));
});
