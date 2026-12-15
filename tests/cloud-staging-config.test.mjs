import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {stagingConfig} from "../scripts/configure-cloud-staging.mjs";
const load=name=>JSON.parse(readFileSync(new URL("../"+name,import.meta.url),"utf8"));
const prod=load("wrangler.json"),stage=load("wrangler.staging.json");
const id="11111111-2222-4333-8444-555555555555",origin="https://learnstep-staging.example.workers.dev";
test("staging uses isolated database, separate worker, disabled login and no preview URLs",()=>{
 const config=stagingConfig(stage,prod,id,origin);
 assert.equal(config.name,"learnstep-staging");assert.equal(config.d1_databases[0].database_id,id);
 assert.equal(config.vars.ACCOUNT_D1_ENABLED,"false");assert.equal(config.preview_urls,false);
 assert.equal(config.vars.ACCOUNT_ORIGIN,origin);assert.equal(config.assets.directory,"./build/cloudflare-angular");
 assert.equal(config.routes,undefined);assert.equal(config.durable_objects.bindings[0].script_name,undefined);
});
test("staging rejects production DB, production origin, malformed IDs and routing",()=>{
 for(const bad of [prod.d1_databases[0].database_id,prod.d1_databases[0].database_id.toUpperCase(),"bad"])assert.throws(()=>stagingConfig(stage,prod,bad,origin));
 for(const bad of ["https://learn-step.dev",origin+"/",origin+"/api","http://learnstep-staging.example.workers.dev"])assert.throws(()=>stagingConfig(stage,prod,id,bad));
 assert.throws(()=>stagingConfig({...stage,routes:["learn-step.dev/*"]},prod,id,origin));
});

test("bound staging config is generated from the isolated template, not production",()=>{
 const bound=load("wrangler.staging.bound.json");
 assert.deepEqual(bound,stagingConfig(stage,prod,bound.d1_databases[0].database_id,bound.vars.ACCOUNT_ORIGIN,true));
 assert.notEqual(bound.d1_databases[0].database_id,prod.d1_databases[0].database_id);
});

test("explicit activation requires all three runtime secrets, not values, and retains isolation",()=>{
 const bound=load("wrangler.staging.bound.json");
 assert.equal(bound.vars.ACCOUNT_D1_ENABLED,"true");
 assert.deepEqual(bound.secrets.required,["GOOGLE_CLIENT_ID","GOOGLE_CLIENT_SECRET","ACCOUNT_SESSION_SECRET"]);
 assert.equal(bound.preview_urls,false);
 assert.equal(prod.vars.ACCOUNT_D1_ENABLED,"false");
 assert.equal(prod.vars.ACCOUNT_ORIGIN,"https://learn-step.dev");
 assert.equal(prod.previews.vars.ACCOUNT_D1_ENABLED,"false");
 assert.ok(!prod.previews.d1_databases?.length);
 assert.throws(()=>stagingConfig(stage,prod,id,origin,"true"));
 assert.throws(()=>stagingConfig(stage,prod,prod.d1_databases[0].database_id,origin,true));
});

test("Workers AI is bound only to isolated staging and probe requests reach the worker",()=>{
 const bound=load("wrangler.staging.bound.json");assert.deepEqual(bound.ai,{binding:"AI"});assert.equal(prod.ai,undefined);assert.ok(bound.assets.run_worker_first.includes("/api/ai-probe/*"));
});
