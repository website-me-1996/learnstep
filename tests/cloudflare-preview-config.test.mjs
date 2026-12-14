import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {accountCloud} from "../account-cloud-worker.js";
const config=JSON.parse(readFileSync(new URL("../wrangler.json",import.meta.url),"utf8"));
test("branch preview declares isolated durable objects and no production D1 binding",()=>{
  assert.ok(config.d1_databases.some(db=>db.binding==="LEARNERS_DB"));
  assert.equal(config.previews.vars.ACCOUNT_D1_ENABLED,"false");
  assert.deepEqual(config.previews.durable_objects.bindings,[{name:"LEARNER_PROGRESS",class_name:"LearnerProgress"}]);
  assert.ok(!config.previews.d1_databases?.length);
  assert.ok(!config.previews.durable_objects.bindings.some(binding=>binding.script_name));
});
test("preview without learner database reports cloud login as unavailable",async()=>{
  const env={...config.previews.vars,LEARNER_PROGRESS:{}};
  const response=await accountCloud(new Request("https://preview.example/api/account/v1/status"),env);
  assert.equal(response.status,200);
  assert.deepEqual(await response.json(),{configured:false,account:null});
  const login=await accountCloud(new Request("https://preview.example/api/account/v1/login"),env);
  assert.equal(login.status,503);
});
