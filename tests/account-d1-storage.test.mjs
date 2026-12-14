import test from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {readFileSync} from "node:fs";
import {accountD1Snapshot,startAccountSession,hasAccountSession,endAccountSession} from "../account-d1-storage.js";
import {accountCloud} from "../account-cloud-worker.js";
import {emptySnapshot} from "../account-cloud-data.js";
const migration=readFileSync(new URL("../migrations/learners/0001_account_storage.sql",import.meta.url),"utf8");
// Real SQLite executes the exact production SQL; adapter supplies D1 response
// shapes and atomic batch. No remote database or mocked query outcomes.
function database(){
  const sqlite=new DatabaseSync(":memory:");
  sqlite.exec("PRAGMA foreign_keys=ON;"+migration);
  sqlite.exec(migration);
  const db={
    failPart:false,
    prepare(sql){
      return {bind(...values){
        return {
          async all(){return {success:true,results:sqlite.prepare(sql).all(...values)};},
          async first(){return sqlite.prepare(sql).get(...values)??null;},
          async run(){
            if(db.failPart&&sql.startsWith("INSERT INTO learner_snapshot_chunks"))throw Error("injected interruption");
            return {success:true,meta:{changes:Number(sqlite.prepare(sql).run(...values).changes)}};
          }
        };
      }};
    },
    async batch(statements){
      sqlite.exec("BEGIN IMMEDIATE");
      try{const results=[];for(const s of statements)results.push(await s.run());sqlite.exec("COMMIT");return results;}
      catch(error){sqlite.exec("ROLLBACK");throw error;}
    }
  };
  return {db,sqlite};
}
const a="A".repeat(43),b="B".repeat(43),url="https://example.test/api/account/v1/snapshot";
const snap=value=>({version:1,local:{"khotwa-growth-v1":value},workspaces:{}});
const put=(v,revision)=>new Request(url,{method:"PUT",headers:{"If-Match":'"'+revision+'"',"Content-Type":"application/json"},body:JSON.stringify(v)});
const get=()=>new Request(url);
test("actual SQL: multi-chunk Unicode roundtrip, per-account isolation, stale revision and rollback",async()=>{
  const {db,sqlite}=database();
  try{
    const one=snap("ع".repeat(250000));
    assert.equal((await accountD1Snapshot(put(one,0),db,a)).status,200);
    assert.deepEqual((await (await accountD1Snapshot(get(),db,a)).json()).snapshot,one);
    assert.equal(sqlite.prepare("SELECT COUNT(*) AS n FROM learner_snapshot_chunks").get().n,2);
    assert.deepEqual(await (await accountD1Snapshot(get(),db,b)).json(),{revision:0,savedAt:null,snapshot:null});
    assert.equal((await accountD1Snapshot(put(snap("other"),0),db,b)).status,200);
    assert.equal((await accountD1Snapshot(put(snap("stale"),0),db,a)).status,412);
    db.failPart=true;
    assert.equal((await accountD1Snapshot(put(snap("failed"),1),db,a)).status,503);
    db.failPart=false;
    assert.deepEqual((await (await accountD1Snapshot(get(),db,a)).json()).snapshot,one);
    assert.equal((await accountD1Snapshot(put(snap("new"),1),db,a)).status,200);
    assert.equal(sqlite.prepare("SELECT COUNT(*) AS n FROM learner_snapshot_chunks WHERE account_id=?").get(a).n,1);
    assert.deepEqual((await (await accountD1Snapshot(get(),db,b)).json()).snapshot,snap("other"));
    const invalid={...emptySnapshot(),local:{apiKey:"secret"}};
    assert.equal((await accountD1Snapshot(put(invalid,2),db,a)).status,400);
    assert.equal((await accountD1Snapshot(put(snap("x".repeat(4194304)),2),db,a)).status,413);
    assert.equal((await accountD1Snapshot(new Request(url,{method:"PUT",body:"{}"}),db,a)).status,428);
  }finally{sqlite.close();}
});
test("legacy account import retains revision, original timestamp and does not overwrite newer D1 state",async()=>{
  const {db,sqlite}=database();
  try{
    let reads=0;
    const prior={revision:7,savedAt:123456,snapshot:snap("legacy")};
    const legacy=async()=>{reads++;return prior;};
    assert.deepEqual(await (await accountD1Snapshot(get(),db,a,legacy)).json(),prior);
    assert.equal((await accountD1Snapshot(put(snap("new"),7),db,a,legacy)).status,200);
    assert.deepEqual((await (await accountD1Snapshot(get(),db,a,legacy)).json()).snapshot,snap("new"));
    assert.equal(reads,1);
    assert.equal((await accountD1Snapshot(get(),db,b,async()=>{throw Error("old unavailable");})).status,503);
    assert.equal(sqlite.prepare("SELECT COUNT(*) AS n FROM learner_accounts").get().n,1);
  }finally{sqlite.close();}
});
test("sessions are hashed, expire and can be revoked",async()=>{
  const {db,sqlite}=database();
  try{
    const sid="S".repeat(43);
    await startAccountSession(db,a,sid,Date.now()+60000);
    assert.equal(await hasAccountSession(db,a,sid),true);
    assert.equal(await hasAccountSession(db,b,sid),false);
    assert.notEqual(sqlite.prepare("SELECT session_hash FROM learner_sessions").get().session_hash,sid);
    await endAccountSession(db,a,sid);
    assert.equal(await hasAccountSession(db,a,sid),false);
    await startAccountSession(db,a,sid,Date.now()-1);
    assert.equal(await hasAccountSession(db,a,sid),false);
  }finally{sqlite.close();}
});
test("authenticated account API writes and restores real SQL state, blocks forged identity and revoked cookie",async()=>{
  const {db,sqlite}=database(),originalFetch=globalThis.fetch;
  let legacyReads=0;
  const env={ACCOUNT_D1_ENABLED:"true",LEARNERS_DB:db,ACCOUNT_SESSION_SECRET:"s".repeat(64),ACCOUNT_ORIGIN:"https://example.test",GOOGLE_CLIENT_ID:"fixture-id",GOOGLE_CLIENT_SECRET:"fixture-secret",
    LEARNER_PROGRESS:{idFromName:n=>n,get:()=>({fetch:async()=>{legacyReads++;return Response.json({revision:0,savedAt:null,snapshot:null});}})}};
  const prefix="https://example.test/api/account/v1";
  let subject="fixture-user-one";
  globalThis.fetch=async(input,options)=>{
    if(input==="https://oauth2.googleapis.com/token"){assert.ok(options.body.get("code_verifier"));return Response.json({access_token:"fixture"});}
    if(input==="https://openidconnect.googleapis.com/v1/userinfo")return Response.json({sub:subject,email_verified:true});
    throw Error("Unexpected network");
  };
  async function login(){
    const start=await accountCloud(new Request(prefix+"/login"),env);
    const state=new URL(start.headers.get("Location")).searchParams.get("state");
    const loginCookie=start.headers.get("Set-Cookie").split(";")[0];
    const callback=await accountCloud(new Request(prefix+"/callback?code=fixture&state="+state,{headers:{Cookie:loginCookie}}),env);
    assert.match(callback.headers.get("Location"),/signed-in/);
    const cookies=callback.headers.getSetCookie();
    const session=cookies.find(s=>s.startsWith("__Host-learnstep-account=")).split(";")[0];
    const status=await (await accountCloud(new Request(prefix+"/status",{headers:{Cookie:session}}),env)).json();
    assert.ok(status.account);
    return {session,account:status.account};
  }
  const call=(device,method="GET",body,account=device.account)=>accountCloud(new Request(prefix+"/snapshot",{method,headers:{Cookie:device.session,Origin:"https://example.test","X-Learnstep-Account":account,"Content-Type":"application/json","If-Match":'"0"'},...(body?{body:JSON.stringify(body)}:{})}),env);
  try{
    const first=await login(),second=await login();
    assert.equal(first.account,second.account);
    assert.equal((await call(first,"PUT",snap("first-device"))).status,200);
    assert.deepEqual((await (await call(second)).json()).snapshot,snap("first-device"));
    subject="fixture-user-two";
    const other=await login();
    assert.notEqual(first.account,other.account);
    assert.equal((await call(other,"GET",undefined,first.account)).status,409);
    assert.equal((await (await call(other)).json()).revision,0);
    assert.equal((await accountCloud(new Request(prefix+"/logout",{method:"POST",headers:{Origin:env.ACCOUNT_ORIGIN,Cookie:first.session}}),env)).status,200);
    assert.equal((await call(first)).status,401);
    assert.equal((await call(second)).status,200);
    assert.ok(legacyReads>=1);
  }finally{globalThis.fetch=originalFetch;sqlite.close();}
});
