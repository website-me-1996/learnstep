import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const load=name=>JSON.parse(readFileSync(new URL("../"+name,import.meta.url),"utf8"));
test("production Angular candidate preserves legacy worker identity and storage; previews remain isolated",()=>{
 const original=load("wrangler.json"),candidate=load("wrangler.production-angular.json"),staging=load("wrangler.staging.bound.json");
 for(const key of ["name","main","compatibility_date","durable_objects","migrations","d1_databases","previews"])assert.deepEqual(candidate[key],original[key],key);
 assert.notEqual(candidate.name,staging.name);
 assert.notEqual(candidate.d1_databases[0].database_id,staging.d1_databases[0].database_id);
 assert.deepEqual(candidate.assets,{...original.assets,directory:"./build/cloudflare-angular",run_worker_first:[...original.assets.run_worker_first,"/api/model-assets/*"]});
 assert.equal(candidate.vars.ACCOUNT_ORIGIN,"https://learn-step.dev");
 assert.equal(candidate.vars.ACCOUNT_D1_ENABLED,"true");
 assert.equal(original.vars.ACCOUNT_D1_ENABLED,"false");
 assert.deepEqual(candidate.vars,{...original.vars,ACCOUNT_D1_ENABLED:"true"});
 assert.equal(staging.vars.ACCOUNT_D1_ENABLED,"true");
 assert.deepEqual(candidate.secrets.required,["GOOGLE_CLIENT_ID","GOOGLE_CLIENT_SECRET","ACCOUNT_SESSION_SECRET"]);
 assert.equal(candidate.previews.vars.ACCOUNT_D1_ENABLED,"false");
 assert.ok(!candidate.previews.d1_databases?.length);
});
