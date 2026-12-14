// Verify deployed bytes, not just the packer's output or manifest claims.
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
const origin="https://learnstep-staging.ahmed-esssam-ashour.workers.dev";
const assets=[
 {name:"ort-wasm-simd-threaded.asyncify-CxOG5pUO.wasm",bytes:26861777,sha:"49871f5a4409519797e127440868a6d1923339d9185907f301a5b2a1d90af082"},
 {name:"ort-wasm-simd-threaded.jsep-Dt1SEu-e.wasm",bytes:28352885,sha:"62ff86b2f2fa3a79eb87a7e4720e8ea9051942bf975f314181bf7dcef2feac06"}
];
const get=(path,method="GET")=>fetch(origin+path,{method,redirect:"error",headers:{"Accept-Encoding":"identity"},signal:AbortSignal.timeout(120000)});
const page=await get("/learning-paths/angular/ng-ts-03");
assert.equal(page.status,200);
assert.match(page.headers.get("content-type")||"",/text\/html/);
assert.equal(page.headers.get("cross-origin-embedder-policy"),"credentialless");
assert.equal(page.headers.get("cross-origin-opener-policy"),"same-origin");
await page.body?.cancel();
for(const {name,bytes,sha} of assets){
 const path="/assets/"+name;
 const manifestResponse=await get(path+".parts.json");
 assert.equal(manifestResponse.status,200);
 const manifest=await manifestResponse.json();
 assert.equal(manifest.bytes,bytes);
 assert.equal(manifest.sha256,sha);
 assert.equal(manifest.parts.reduce((n,p)=>n+p.bytes,0),bytes);
 const response=await get(path);
 assert.equal(response.status,200,name);
 assert.match(response.headers.get("content-type")||"",/^application\/wasm\b/);
 assert.equal(response.headers.get("cross-origin-resource-policy"),"same-origin");
 const data=Buffer.from(await response.arrayBuffer());
 assert.equal(data.length,bytes,name);
 assert.equal(data.subarray(0,4).toString("hex"),"0061736d");
 assert.equal(createHash("sha256").update(data).digest("hex"),sha,name);
 const head=await get(path,"HEAD");
 assert.equal(head.status,200,name);
 assert.match(head.headers.get("content-type")||"",/^application\/wasm\b/);
 console.log("LIVE WASM verified",name,bytes,sha,"HEAD",head.status);
}
console.log("Staging delivers both original ONNX binaries, byte for byte.");
