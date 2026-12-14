import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {execFileSync} from "node:child_process";
const load=name=>JSON.parse(readFileSync(new URL("../"+name,import.meta.url),"utf8"));
const prod=load("wrangler.production-angular.json"),legacy=load("wrangler.json"),staging=load("wrangler.staging.bound.json");
assert.equal(prod.name,"1");
assert.equal(prod.vars.ACCOUNT_ORIGIN,"https://learn-step.dev");
assert.equal(prod.vars.ACCOUNT_D1_ENABLED,"true","Production Angular accounts must remain enabled across deployments");
assert.equal(legacy.vars.ACCOUNT_D1_ENABLED,"false","Legacy rollback config must not activate accounts");
assert.equal(prod.d1_databases[0].database_name,"learnstep-learners-v1");
assert.equal(prod.d1_databases[0].database_id,"e5ccdba0-044f-4a4b-92a3-3f702d890c42");
assert.notEqual(prod.d1_databases[0].database_id,staging.d1_databases[0].database_id);
for(const key of ["name","main","compatibility_date","durable_objects","migrations","d1_databases","previews"])assert.deepEqual(prod[key],legacy[key],key);
assert.equal(prod.assets.directory,"./build/cloudflare-angular");
assert.ok(prod.assets.run_worker_first.includes("/api/model-assets/*"));
assert.equal(prod.previews.vars.ACCOUNT_D1_ENABLED,"false");
assert.ok(!prod.previews.d1_databases?.length);
assert.deepEqual(prod.secrets.required,["GOOGLE_CLIENT_ID","GOOGLE_CLIENT_SECRET","ACCOUNT_SESSION_SECRET"]);
if(process.env.WRANGLER_CI_OVERRIDE_NAME)assert.equal(process.env.WRANGLER_CI_OVERRIDE_NAME,prod.name,"Wrong connected Worker");
const release=load("build/cloudflare-angular/learnstep-release.json");
assert.equal(release.mode,"angular");
assert.equal(release.commit,execFileSync("git",["rev-parse","HEAD"],{encoding:"utf8"}).trim(),"Stale build artifact");
// Same package and asset checks as staging, with staging config independently validated.
// This command has no deployment or database side effects.
console.log("Production target, exact build and isolated account configuration verified.");
