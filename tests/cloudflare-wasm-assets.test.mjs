import test from "node:test";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {serveCloudflareWasm} from "../cloudflare-wasm-assets.js";
const name="ort-wasm-simd-threaded.jsep-fixture.wasm";
const bytes=Buffer.alloc(28*1024*1024,127);
const parts=[bytes.subarray(0,12*1024*1024),bytes.subarray(12*1024*1024,24*1024*1024),bytes.subarray(24*1024*1024)];
const manifest={version:1,bytes:bytes.length,sha256:createHash("sha256").update(bytes).digest("hex"),parts:parts.map((p,i)=>({name:name+".part-"+i,bytes:p.length}))};
const request=(method="GET")=>new Request("https://staging.example/assets/"+name,{method});
function binding(missing=false,mode="normal"){
  return {async fetch(req){
    const key=new URL(req.url).pathname;
    if(key.endsWith(".parts.json"))return Response.json(manifest);
    const i=Number(key.split("-").at(-1));
    if(missing&&i===1)return new Response("missing",{status:404});
    if(mode==="html"&&i===1)return new Response("<html>fallback</html>",{headers:{"Content-Type":"text/html"}});
    if(mode==="short"&&i===1)return new Response(parts[i].subarray(0,-1));
    if(mode==="wrong_header"&&i===1)return new Response(parts[i],{headers:{"Content-Length":"1"}});
    if(mode==="no_length")return new Response(new ReadableStream({start(c){c.enqueue(parts[i]);c.close();}}));
    if(mode==="encoded")return new Response(parts[i],{headers:{"Content-Length":"123","Content-Encoding":"gzip"}});
    return new Response(parts[i],{headers:{"Content-Length":String(parts[i].length)}});
  }};
}
test("oversized WASM streams byte-for-byte and has the original MIME and length",async()=>{
  const r=await serveCloudflareWasm(request(),binding());
  assert.equal(r.status,200);assert.equal(r.headers.get("content-type"),"application/wasm");
  assert.equal(r.headers.get("content-length"),String(bytes.length));
  assert.deepEqual(Buffer.from(await r.arrayBuffer()),bytes);
  const h=await serveCloudflareWasm(request("HEAD"),binding());
  assert.equal(h.headers.get("content-length"),String(bytes.length));assert.equal(await h.text(),"");
});
test("missing part fails closed and unrelated API routes are untouched",async()=>{
  assert.equal((await serveCloudflareWasm(request(),binding(true))).status,503);
  assert.equal(await serveCloudflareWasm(new Request("https://staging.example/api/account/v1/status"),binding()),null);
});

test("static asset responses without content-length and decoded compressed responses remain valid",async()=>{
 for(const mode of ["no_length","encoded"]){
  const r=await serveCloudflareWasm(request(),binding(false,mode));
  assert.equal(r.status,200);
  assert.equal(r.headers.get("X-Learnstep-Wasm-Version"),"2");
  assert.equal(createHash("sha256").update(Buffer.from(await r.arrayBuffer())).digest("hex"),manifest.sha256);
 }
});
test("rejects SPA fallbacks, incorrect declared sizes and truncated actual bytes",async()=>{
 for(const [mode,reason] of [["html","part_response_1"],["wrong_header","part_length_1"]]){
  const r=await serveCloudflareWasm(request(),binding(false,mode));
  assert.equal(r.status,503);assert.equal(r.headers.get("X-Learnstep-Wasm-Error"),reason);
 }
 const r=await serveCloudflareWasm(request(),binding(false,"short"));
 await assert.rejects(()=>r.arrayBuffer(),/part_size/);
});
