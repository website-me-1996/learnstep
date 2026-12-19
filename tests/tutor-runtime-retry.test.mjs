import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import vm from "node:vm";
const source=readFileSync(new URL("../public/tutor-offline-sw.js",import.meta.url),"utf8");
const url="https://staging.example/assets/ort-wasm-test.wasm";
const bytes=Uint8Array.of(0,97,115,109,1,0,0,0);
function setup(fetcher,failRead=false){
 const handlers={},stored=new Map();
 const cache={match:async request=>{if(failRead)throw Error("cache_read");return stored.get(request.url)?.clone();},put:async(request,response)=>{stored.set(request.url,new Response(await response.arrayBuffer(),{headers:response.headers}));}};
 vm.runInNewContext(source,{self:{location:{origin:"https://staging.example"},addEventListener:(type,handler)=>{handlers[type]=handler;}},URL,Response,Headers,DataView,Uint8Array,AbortController,crypto,caches:{open:async()=>cache},fetch:fetcher,setTimeout:(fn,ms)=>ms===30000?1:fn(),clearTimeout:()=>{}});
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

test("packed WASM bypasses the monolithic transport, validates SHA-256 and caches only complete runtime",async()=>{
 const full=new Uint8Array(26*1024*1024);full.set(bytes);
 const digest=[...new Uint8Array(await crypto.subtle.digest("SHA-256",full))].map(v=>v.toString(16).padStart(2,"0")).join("");
 const name="ort-wasm-simd-threaded.jsep-Test.wasm",path="https://staging.example/assets/"+name;
 const sizes=[12*1024*1024,12*1024*1024,2*1024*1024];let calls=0,attempts=0;
 const {request,stored}=setup(async input=>{
  calls++;const url=String(input);
  if(url.endsWith(".parts.json"))return Response.json({version:1,bytes:full.length,sha256:digest,parts:sizes.map((bytes,i)=>({name:name+".part-"+i,bytes}))});
  const i=Number(url.split(".part-")[1]);assert.ok(Number.isInteger(i)&&i>=0&&i<3);
  if(i===1&&attempts++===0)throw Error("QUIC interrupted");
  const offset=sizes.slice(0,i).reduce((a,b)=>a+b,0);
  return new Response(full.slice(offset,offset+sizes[i]));
 });
 assert.equal((await (await request(path)).arrayBuffer()).byteLength,full.length);
 assert.equal(calls,5);assert.equal(stored.size,1);
 assert.equal((await (await request(path)).arrayBuffer()).byteLength,full.length);assert.equal(calls,5);
});

test("runtime downloads even if an opened cache fails on match",async()=>{
 const {request,stored}=setup(async()=>new Response(bytes),true);
 assert.deepEqual(new Uint8Array(await (await request()).arrayBuffer()),bytes);
 assert.equal(stored.size,1);
});
