// Verify deployed bytes, not just the packer's output or manifest claims.
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {assetInfo,modelChunkBytes,publishedWeightRoot,validPublishedManifest} from "../model-asset-paths.js";
const origin="https://learnstep-staging.ahmed-esssam-ashour.workers.dev";
const assets=[
 {name:"ort-wasm-simd-threaded.asyncify-CxOG5pUO.wasm",bytes:26861777,sha:"49871f5a4409519797e127440868a6d1923339d9185907f301a5b2a1d90af082"},
 {name:"ort-wasm-simd-threaded.jsep-Dt1SEu-e.wasm",bytes:28352885,sha:"62ff86b2f2fa3a79eb87a7e4720e8ea9051942bf975f314181bf7dcef2feac06"}
];
const get=(path,method="GET")=>fetch(origin+path,{method,redirect:"error",headers:{"Accept-Encoding":"identity"},signal:AbortSignal.timeout(120000)});
// GitHub PR checks and Workers Builds start concurrently. Do not judge an
// older deployment. Wait a bounded interval for the new handler marker.
let ready=false;
const qwen=assetInfo("balanced","onnx/model_quantized.onnx");
const root=publishedWeightRoot(qwen);
let staticManifest;
for(let attempt=0;attempt<60;attempt++){
 const probe=await get("/assets/"+assets[0].name,"HEAD");
 const marker=probe.headers.get("X-Learnstep-Wasm-Version");
 const modelProbe=await get(assetInfo("light","tokenizer_config.json").path,"HEAD");
 const candidate=await get(root+"/manifest.json");
 if(candidate.ok){try{staticManifest=await candidate.json();}catch{}}
 if(marker==="2"&&modelProbe.headers.get("X-Learnstep-Model-Assets")==="2"&&validPublishedManifest(staticManifest,qwen)){ready=true;break;}
 console.log("Staging handler not yet deployed",attempt+1,probe.status,marker);
 await new Promise(resolve=>setTimeout(resolve,10000));
}
assert.ok(ready,"Expected WASM and verified Qwen static package were not deployed");
for(const index of [0,52,staticManifest.parts.length-1]){
 const part=staticManifest.parts[index];const result=await get(root+"/"+part.name);
 assert.equal(result.status,200);const data=Buffer.from(await result.arrayBuffer());
 assert.equal(data.length,part.bytes);assert.equal(createHash("sha256").update(data).digest("hex"),part.sha256);
 console.log("LIVE static Qwen part verified",index,part.bytes,part.sha256);
}
for(const profile of ["light","balanced"]){
 const result=await get(assetInfo(profile,"tokenizer_config.json").path);
 assert.equal(result.status,200,"Staging model asset "+profile+" "+(result.ok?"":await result.text()));
 const data=await result.json();assert.ok(data&&typeof data==="object");
 console.log("LIVE pinned tokenizer asset",profile,result.status);
 if(profile==="balanced")continue; // Qwen now uses static assets, not Worker ranges.
 const weight=assetInfo(profile,"onnx/model_quantized.onnx");
 const range=await fetch(origin+weight.path,{headers:{Range:"bytes=0-"+(modelChunkBytes-1),"Accept-Encoding":"identity"},signal:AbortSignal.timeout(120000)});
 assert.equal(range.status,206,profile+" range "+(range.ok?"":await range.text()));
 const match=/^bytes 0-(\d+)\/(\d+)$/.exec(range.headers.get("Content-Range")||"");
 assert.ok(match&&Number(match[2])<=weight.limit&&Number(match[1])===modelChunkBytes-1);
 assert.equal((await range.arrayBuffer()).byteLength,modelChunkBytes);
 console.log("LIVE bounded weight range",profile,match[0]);
}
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
 assert.equal(response.status,200,name+" "+(response.headers.get("X-Learnstep-Wasm-Error")||""));
 assert.match(response.headers.get("content-type")||"",/^application\/wasm\b/);
 assert.equal(response.headers.get("cross-origin-resource-policy"),"same-origin");
 const data=Buffer.from(await response.arrayBuffer());
 assert.equal(data.length,bytes,name);
 assert.equal(data.subarray(0,4).toString("hex"),"0061736d");
 assert.equal(createHash("sha256").update(data).digest("hex"),sha,name);
 const head=await get(path,"HEAD");
 assert.equal(head.status,200,name+" "+(head.headers.get("X-Learnstep-Wasm-Error")||""));
 assert.match(head.headers.get("content-type")||"",/^application\/wasm\b/);
 console.log("LIVE WASM verified",name,bytes,sha,"HEAD",head.status);
}
console.log("Staging delivers both original ONNX binaries, byte for byte.");
