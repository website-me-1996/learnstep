import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import vm from "node:vm";
const source=readFileSync(new URL("../public/tutor-offline-sw.js",import.meta.url),"utf8");
const url="https://staging.example/assets/ort-wasm-test.wasm";
const bytes=Uint8Array.of(0,97,115,109,1,0,0,0);
function setup(fetcher){
 const handlers={},stored=new Map();
 const cache={match:async request=>stored.get(request.url)?.clone(),put:async(request,response)=>{stored.set(request.url,new Response(await response.arrayBuffer(),{headers:response.headers}));}};
 vm.runInNewContext(source,{self:{location:{origin:"https://staging.example"},addEventListener:(type,handler)=>{handlers[type]=handler;}},URL,Response,Headers,DataView,caches:{open:async()=>cache},fetch:fetcher,setTimeout:fn=>fn()});
 function request(path=url){let result;handlers.fetch({request:new Request(path),respondWith:p=>{result=p;}});return result;}
 return {request,stored};
}
test("runtime retry handles a transport failure and a truncated response; only complete bytes cached",async()=>{
 let attempts=0;
 const {request,stored}=setup(async()=>{
  attempts++;
  if(attempts===1)throw Error("QUIC transport");
  if(attempts===2)return new Response(bytes,{headers:{"Content-Type":"application/wasm","Content-Length":"12"}});
  return new Response(bytes,{headers:{"Content-Type":"application/wasm","Content-Length":"8"}});
 });
 assert.deepEqual(new Uint8Array(await (await request()).arrayBuffer()),bytes);
 assert.equal(attempts,3);assert.equal(stored.size,1);
 assert.deepEqual(new Uint8Array(await (await request()).arrayBuffer()),bytes);
 assert.equal(attempts,3);
 assert.equal(request("https://staging.example/api/account/v1/status"),undefined);
});
test("retry is bounded and a failed runtime is not cached",async()=>{
 let attempts=0;const {request,stored}=setup(async()=>{attempts++;throw Error("network");});
 await assert.rejects(request(),/network/);assert.equal(attempts,3);assert.equal(stored.size,0);
});

test("hashed model runtime chunks are available offline without caching unrelated application scripts",async()=>{
 let attempts=0;const {request}=setup(async()=>{attempts++;if(attempts>1)throw Error("offline");return new Response("export const test=1;",{headers:{"Content-Type":"application/javascript"}});});
 const path="https://staging.example/assets/tutor-runtime-onnx-Abc123.js";
 assert.equal(await (await request(path)).text(),"export const test=1;");
 assert.equal(await (await request(path)).text(),"export const test=1;");
 assert.equal(attempts,1);assert.equal(request("https://staging.example/assets/main-Abc.js"),undefined);
});
