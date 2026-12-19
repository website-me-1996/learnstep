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
  for(const key of ["khotwa-growth-v1","learnstep-adaptive-v1:default","learnstep-adaptive-v1:learner-a","learnstep-history-v1:default","learnstep-history-v1:learner-a","learnstep-certificates-v1:default","learnstep-certificates-v1:learner-a","learnstep-practice-v1:default:student-filter","learnstep-db-visual-v1:learner-a:db-1","learnstep-preferences-v1"])assert.ok(isLearningKey(key),key);
  for(const key of ["learnstep-sync-code-v1:default","learnstep-adaptive-v1:invalid","learnstep-history-v1:invalid","learnstep-certificates-v1:invalid","apiKey","oaw-profile","khotwa-learner:default:password","learnstep-cloud-owner"])assert.equal(isLearningKey(key),false,key);
  assert.ok(validSnapshot(emptySnapshot()));
  assert.ok(validSnapshot({version:1,local:{"learnstep-adaptive-v1:default":"[]"},workspaces:{}}));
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

test("deployment readiness exposes only booleans and fails closed without schema",async()=>{
 const origin="https://example.test",request=()=>new Request(origin+"/api/account/v1/health");
 const db={prepare(){return {all:async()=>({success:true,results:[{name:"learner_accounts"},{name:"learner_sessions"},{name:"learner_snapshot_chunks"}]})};}};
 const ready={...env,LEARNERS_DB:db};
 const r=await accountCloud(request(),ready);
 assert.equal(r.status,200);
 assert.deepEqual(await r.json(),{ready:true,schemaReady:true,loginConfigured:true,legacyBinding:true});
 const missing=await accountCloud(request(),{...ready,LEARNERS_DB:{prepare(){throw Error("database missing");}}});
 assert.equal(missing.status,503);
 assert.equal((await missing.json()).schemaReady,false);
 assert.equal((await accountCloud(request(),{...ready,ACCOUNT_D1_ENABLED:"false"})).status,503);
 assert.equal((await accountCloud(new Request("https://other.test/api/account/v1/health"),ready)).status,403);
});

test("OAuth callback reports only fixed diagnostic codes without leaking provider data",async()=>{
 const original=globalThis.fetch;
 const invoke=async({mode="invalid_client",missingCookie=false,wrongState=false,denied=false}={})=>{
  const login=await accountCloud(new Request(url+"/login"),env);
  const state=new URL(login.headers.get("Location")).searchParams.get("state");
  const cookie=login.headers.get("Set-Cookie").split(";")[0];
  globalThis.fetch=async (input,options)=>{
   assert.equal(options.redirect,"manual");
   if(input==="https://oauth2.googleapis.com/token"){
    if(mode==="network")throw Error("sensitive network details");
    if(mode==="timeout")throw new DOMException("sensitive timeout details","TimeoutError");
    if(mode==="redirect")return new Response(null,{status:307,headers:{Location:"https://unexpected.example/private-secret"}});
    if(mode==="invalid_client")return Response.json({error:"invalid_client",error_description:"private secret"}, {status:401});
    if(mode==="unknown")return Response.json({error:"private secret"},{status:400});
    if(mode==="invalid_grant")return Response.json({error:"invalid_grant"},{status:400});
    return Response.json({access_token:"private token"});
   }
   if(input==="https://openidconnect.googleapis.com/v1/userinfo")return Response.json({sub:"fixture",email_verified:mode!=="unverified"});
   throw Error("unexpected");
  };
  const res=await accountCloud(new Request(url+"/callback?code=private-code&state="+(wrongState?"wrong":state)+(denied?"&error=access_denied":""),{headers:missingCookie?{}:{Cookie:cookie}}),env);
  const target=new URL(res.headers.get("Location"));
  assert.equal(target.searchParams.get("cloud"),"error");
  assert.equal(target.pathname,"/settings");
  assert.doesNotMatch(target.href,/private|sensitive|fixture/);
  assert.match(res.headers.get("Set-Cookie"),/Max-Age=0/);
  return target.searchParams.get("reason");
 };
 try{
  assert.equal(await invoke({missingCookie:true}),"login_cookie_missing");
  assert.equal(await invoke({wrongState:true}),"state_mismatch");
  assert.equal(await invoke({denied:true}),"access_denied");
  assert.equal(await invoke(),"token_invalid_client");
  assert.equal(await invoke({mode:"invalid_grant"}),"token_invalid_grant");
  assert.equal(await invoke({mode:"unknown"}),"token_rejected");
  assert.equal(await invoke({mode:"network"}),"token_network");
  assert.equal(await invoke({mode:"timeout"}),"token_timeout");
  assert.equal(await invoke({mode:"redirect"}),"token_redirect");
  assert.equal(await invoke({mode:"unverified"}),"userinfo_identity");
  assert.equal(await invoke({mode:"session"}),"session_failed");
 }finally{globalThis.fetch=original;}
});

test("Google token and userinfo calls refuse redirects without forwarding credentials",async()=>{
 const original=globalThis.fetch;
 let calls=[];
 try{
   const login=await accountCloud(new Request(url+"/login"),env);
   const state=new URL(login.headers.get("Location")).searchParams.get("state");
   const cookie=login.headers.get("Set-Cookie").split(";")[0];
   globalThis.fetch=async(input,options)=>{
      calls.push(input);
      assert.equal(options.redirect,"manual");
      if(input==="https://oauth2.googleapis.com/token")return Response.json({access_token:"fixture-secret"});
      if(input==="https://openidconnect.googleapis.com/v1/userinfo")return new Response(null,{status:302,headers:{Location:"https://unexpected.example/"}});
      throw Error("unexpected destination");
   };
   const result=await accountCloud(new Request(url+"/callback?code=fixture&state="+state,{headers:{Cookie:cookie}}),env);
   assert.equal(new URL(result.headers.get("Location")).searchParams.get("reason"),"userinfo_redirect");
   assert.deepEqual(calls,["https://oauth2.googleapis.com/token","https://openidconnect.googleapis.com/v1/userinfo"]);
   assert.doesNotMatch(result.headers.get("Location"),/fixture-secret|unexpected.example/);
 }finally{globalThis.fetch=original;}
});
