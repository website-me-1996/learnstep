import {readFileSync,readdirSync,statSync} from "node:fs";
import assert from "node:assert/strict";
import {assetInfo,publishedWeightRoot,validPublishedManifest} from "../model-asset-paths.js";
import {createHash} from "node:crypto";
import {assertLockedManifest} from "./model-weight-lock.mjs";
import {stagingConfig} from "./configure-cloud-staging.mjs";
const load=name=>JSON.parse(readFileSync(new URL("../"+name,import.meta.url),"utf8"));
const config=load("wrangler.staging.bound.json"),prod=load("wrangler.json");
assert.deepEqual(config,stagingConfig(load("wrangler.staging.json"),prod,config.d1_databases[0].database_id,config.vars.ACCOUNT_ORIGIN,true));
assert.equal(config.d1_databases[0].database_name,"learnstep-learners-staging");
assert.equal(config.vars.ACCOUNT_D1_ENABLED,"true");
assert.equal(config.d1_databases[0].database_id,"64f31835-328f-43c9-b926-a96337deea89");
assert.equal(config.vars.ACCOUNT_ORIGIN,"https://learnstep-staging.ahmed-esssam-ashour.workers.dev");
if(process.env.WRANGLER_CI_OVERRIDE_NAME && process.env.WRANGLER_CI_OVERRIDE_NAME!==config.name)throw Error("Refusing deployment: connected Worker is not learnstep-staging");
console.log("Staging target verified: separate database, no production routes, login enabled with required runtime secrets.");

const assets=new URL("../build/cloudflare-angular/",import.meta.url);
assert.ok(statSync(new URL("index.html",assets)).isFile(),"Angular staging build missing index.html");
const release=JSON.parse(readFileSync(new URL("learnstep-release.json",assets),"utf8"));
assert.equal(release.schema,1);assert.equal(release.mode,"angular");assert.match(release.commit,/^[a-f0-9]{40}$/);
console.log("Candidate build identity:",release.commit);
let count=0;
function verifyAssets(dir){
  for(const entry of readdirSync(dir,{withFileTypes:true})){
    const target=new URL(encodeURIComponent(entry.name)+(entry.isDirectory()?"/":""),dir);
    if(entry.isDirectory()){verifyAssets(target);continue;}
    assert.ok(entry.isFile(),"Unexpected asset type: "+entry.name);
    assert.ok(statSync(target).size<=25*1024*1024,"Oversized Cloudflare asset: "+entry.name);
    count++;
  }
}
verifyAssets(assets);
assert.ok(count<=20000,"Cloudflare Free asset count exceeded");
console.log("Angular staging artifacts verified:",count,"files, each within 25 MiB.");

const qwen=assetInfo("balanced","onnx/model_quantized.onnx");
const qwenRoot=new URL("."+publishedWeightRoot(qwen)+"/",assets);
const manifest=JSON.parse(readFileSync(new URL("manifest.json",qwenRoot),"utf8"));
assert.ok(validPublishedManifest(manifest,qwen),"Missing or invalid Qwen static package");
assertLockedManifest(manifest,qwen);
const whole=createHash("sha256");
for(const part of manifest.parts){
 const bytes=readFileSync(new URL(part.name,qwenRoot));
 assert.equal(bytes.length,part.bytes);
 assert.equal(createHash("sha256").update(bytes).digest("hex"),part.sha256);
 whole.update(bytes);
}
assert.equal(whole.digest("hex"),manifest.sha256);
console.log("Staging Qwen package verified:",manifest.parts.length,"parts",manifest.bytes,"bytes");

for(const file of ["config.json","tokenizer_config.json","tokenizer.json"]){
 const bytes=readFileSync(new URL("metadata/"+file,qwenRoot));
 assert.ok(bytes.length>0&&bytes.length<=16*1024*1024);
 const value=JSON.parse(bytes.toString("utf8"));
 assert.ok(value&&typeof value==="object"&&!Array.isArray(value),"Invalid Qwen metadata "+file);
}

const light=assetInfo("light","onnx/model_quantized.onnx");
const lightRoot=new URL("."+publishedWeightRoot(light)+"/",assets);
const lightManifest=JSON.parse(readFileSync(new URL("manifest.json",lightRoot),"utf8"));
assert.ok(validPublishedManifest(lightManifest,light),"Missing or invalid light model package");
assertLockedManifest(lightManifest,light);
const lightHash=createHash("sha256");
for(const part of lightManifest.parts){
 const bytes=readFileSync(new URL(part.name,lightRoot));assert.equal(bytes.length,part.bytes);
 assert.equal(createHash("sha256").update(bytes).digest("hex"),part.sha256);lightHash.update(bytes);
}
assert.equal(lightHash.digest("hex"),lightManifest.sha256);
for(const file of ["config.json","tokenizer_config.json","tokenizer.json"]){
 const bytes=readFileSync(new URL("metadata/"+file,lightRoot));assert.ok(bytes.length>0&&bytes.length<=16*1024*1024);
 const value=JSON.parse(bytes.toString("utf8"));assert.ok(value&&typeof value==="object"&&!Array.isArray(value));
}
console.log("Staging light package verified:",lightManifest.parts.length,"parts",lightManifest.bytes,"bytes");
