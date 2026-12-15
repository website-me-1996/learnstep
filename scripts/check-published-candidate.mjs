// Read-only release gate: do not confuse an old healthy staging deployment with this candidate.
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {assertLockedManifest} from "./model-weight-lock.mjs";
import {assetInfo,publishedWeightRoot,validPublishedManifest,stagingModelOrigin} from "../model-asset-paths.js";
const expected=process.argv[2];
assert.match(expected||"",/^[a-f0-9]{40}$/,"Pass the full approved candidate commit SHA");
const get=async path=>{
 const response=await fetch(stagingModelOrigin+path,{cache:"no-store",redirect:"error",signal:AbortSignal.timeout(120000)});
 assert.equal(response.status,200,path);return response;
};
const marker=await get("/learnstep-release.json");
assert.match(marker.headers.get("content-type")||"",/application\/json/,"Staging has not published the candidate release marker");
const release=await marker.json();
assert.deepEqual(release,{schema:1,commit:expected,mode:"angular"},"Published staging does not match the approved candidate");
for(const profile of ["light","balanced"]){
 const info=assetInfo(profile,"onnx/model_quantized.onnx"),root=publishedWeightRoot(info);
 const manifest=await (await get(root+"/manifest.json")).json();
 assert.ok(validPublishedManifest(manifest,info),profile+" manifest");
 assertLockedManifest(manifest,info);
 const part=manifest.parts[0],data=Buffer.from(await (await get(root+"/"+part.name)).arrayBuffer());
 assert.equal(data.length,part.bytes);assert.equal(createHash("sha256").update(data).digest("hex"),part.sha256);
 for(const name of ["config.json","tokenizer_config.json","tokenizer.json"]){
  const value=await (await get(root+"/metadata/"+name)).json();
  assert.ok(value&&typeof value==="object"&&!Array.isArray(value));
 }
 console.log("Published pinned package:",profile,manifest.parts.length,"parts");
}
const health=await (await get("/api/account/v1/health")).json();
assert.equal(health.ready,true);assert.equal(health.schemaReady,true);assert.equal(health.loginConfigured,true);assert.equal(health.legacyBinding,true);
console.log("Exact staging commit and account health verified; still run real browser inference and owner OAuth restore.");
