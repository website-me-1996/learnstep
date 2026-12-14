import test from "node:test";
import assert from "node:assert/strict";
import {accountCloud,accountSnapshot} from "../account-cloud-worker.js";
import {validSnapshot,isLearningKey,emptySnapshot} from "../account-cloud-data.js";
const env={ACCOUNT_D1_ENABLED:"true",LEARNERS_DB:{},ACCOUNT_SESSION_SECRET:"x".repeat(64),ACCOUNT_ORIGIN:"https://example.test",GOOGLE_CLIENT_ID:"id",GOOGLE_CLIENT_SECRET:"secret",LEARNER_PROGRESS:{get(){throw Error("must not access without login");}}};
const url="https://example.test/api/account/v1";
test("cloud status reports missing configuration; snapshot rejects anonymous and cross-origin writes",async()=>{
  assert.deepEqual(await (await accountCloud(new Request(url+"/status"),{})).json(),{configured:false,account:null});
  assert.equal((await accountCloud(new Request(url+"/snapshot"),env)).status,401);
  assert.equal((await accountCloud(new Request(url+"/snapshot",{method:"PUT",headers:{Origin:"https://other.test"}}),env)).status,403);
  assert.equal((await accountCloud(new Request(url+"/logout",{method:"POST"}),env)).status,403);
  const login=await accountCloud(new Request(url+"/login"),env);
  assert.equal(login.status,303);
  assert.equal(new URL(login.headers.get("Location")).searchParams.get("code_challenge_method"),"S256");
  assert.match(login.headers.get("Set-Cookie"),/HttpOnly; Secure; SameSite=Lax/);
  const callback=await accountCloud(new Request(url+"/callback?code=bad&state=wrong"),env);
  assert.match(callback.headers.get("Location"),/cloud=error/);
});
test("snapshot allowlist includes learning state and excludes credentials",()=>{
  for(const key of ["khotwa-growth-v1","learnstep-practice-v1:default:student-filter","learnstep-db-visual-v1:learner-a:db-1","learnstep-preferences-v1"])assert.ok(isLearningKey(key),key);
  for(const key of ["learnstep-sync-code-v1:default","apiKey","oaw-profile","khotwa-learner:default:password","learnstep-cloud-owner"])assert.equal(isLearningKey(key),false,key);
  assert.ok(validSnapshot(emptySnapshot()));
  assert.equal(validSnapshot({version:1,local:{apiKey:"secret"},workspaces:{}}),false);
});
test("snapshot writes are revision guarded, chunked, and isolated from legacy progress",async()=>{
  const data=new Map([["progress",{old:true}]]);
  const tx={get:async key=>Array.isArray(key)?new Map(key.filter(k=>data.has(k)).map(k=>[k,data.get(k)])):data.get(key),put:async values=>{for(const [k,v] of Object.entries(values))data.set(k,v);},delete:async keys=>{for(const k of keys)data.delete(k);}};
  const storage={transaction:fn=>fn(tx)};
  const request=(value,revision)=>new Request("https://example.test/internal/account-snapshot",{method:"PUT",headers:{"If-Match":'"'+revision+'"',"Content-Type":"application/json"},body:JSON.stringify(value)});
  assert.equal((await (await accountSnapshot(new Request("https://example.test"),storage)).json()).revision,0);
  const snapshot={version:1,local:{"khotwa-growth-v1":"ع".repeat(80000)},workspaces:{}};
  assert.equal((await accountSnapshot(request(snapshot,0),storage)).status,200);
  assert.equal((await accountSnapshot(request(emptySnapshot(),0),storage)).status,412);
  assert.deepEqual((await (await accountSnapshot(new Request("https://example.test"),storage)).json()).snapshot,snapshot);
  assert.equal((await accountSnapshot(request(emptySnapshot(),1),storage)).status,200);
  assert.deepEqual(data.get("progress"),{old:true});
  assert.equal([...data.keys()].filter(k=>k.startsWith("account-v1:chunk:")).length,1);
});
