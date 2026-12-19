import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {cloudTutor,cloudTutorInternal,reserveCloudTutor,strictWeeklyEvidence,CLOUD_TUTOR_CONSENT_VERSION} from "../cloudflare-cloud-tutor.js";
import {reserveProbe,MODELS} from "../cloudflare-ai-probe.js";
const origin="https://learnstep-staging.ahmed-esssam-ashour.workers.dev";
const secret="test-session-secret-".repeat(4),account="A".repeat(43),other="B".repeat(43);
const evidence={purpose:"weekly",track:"js",family:"scope",attempts:12,tasks:8,firstPass:2,passedTasks:4,recovered:2,unresolved:4,hints:3,predictions:4,correctPredictions:1,repeatedWeakness:true};
function storage(){
 const data=new Map();let tail=Promise.resolve();
 const s={get:async k=>data.get(k),put:async(k,v)=>data.set(k,v),delete:async k=>data.delete(k),transaction(fn){const result=tail.then(()=>fn(s));tail=result.catch(()=>{});return result;}};
 return s;
}
async function signed(id=account,exp=Date.now()+600000){
 const body=Buffer.from(JSON.stringify({kind:"session",sub:"synthetic-google-subject",account:id,sid:"S".repeat(43),exp})).toString("base64url");
 const key=await crypto.subtle.importKey("raw",new TextEncoder().encode(secret),{name:"HMAC",hash:"SHA-256"},false,["sign"]);
 const sig=Buffer.from(await crypto.subtle.sign("HMAC",key,new TextEncoder().encode(body))).toString("base64url");
 return "__Host-learnstep-account="+body+"."+sig;
}
async function fixture(){
 const cookie=await signed(),objects=new Map(),calls=[];
 let active=true;
 const env={ACCOUNT_D1_ENABLED:"true",ACCOUNT_ORIGIN:origin,ACCOUNT_SESSION_SECRET:secret,GOOGLE_CLIENT_ID:"fixture",GOOGLE_CLIENT_SECRET:"fixture",
 LEARNERS_DB:{prepare(sql){assert.match(sql,/learner_sessions/);return {bind(_hash,id,_now){return {first:async()=>active&&[account,other].includes(id)?{active:1}:null};}};}},
 LEARNSTEP_CLOUD_TUTOR_ENABLED:"true",LEARNSTEP_CLOUD_TUTOR_WEEKLY_APPROVED:"true",LEARNSTEP_CLOUD_TUTOR_FREE_CONFIRMED:"true",
 AI:{run:async(model,input)=>{calls.push({model,input});return {response:"scope-boxes"};}},
 LEARNER_PROGRESS:{idFromName:n=>n,get(n){if(!objects.has(n))objects.set(n,storage());return {fetch:r=>cloudTutorInternal(r,objects.get(n))};}}};
 const req=(path="weekly",body=evidence,opts={})=>new Request((opts.host??origin)+"/api/cloud-tutor/v1/"+path,{method:opts.method??"POST",headers:{"Content-Type":opts.contentType??"application/json",Origin:opts.origin??origin,Cookie:opts.cookie??cookie,"X-Learnstep-Account":opts.account??account,...opts.headers},...(opts.signal?{signal:opts.signal}:{}),...((opts.method==="GET"||opts.method==="DELETE")?{}:{body:typeof body==="string"?body:JSON.stringify(body)})});
 const consent=()=>cloudTutor(req("consent",{version:CLOUD_TUTOR_CONSENT_VERSION,accept:true}),env);
 return {env,req,consent,calls,objects,revokeSession:()=>{active=false;}};
}
test("pilot requires signed active account, exact origin and three operator flags",async()=>{
 const {env,req,calls,revokeSession}=await fixture();
 assert.equal((await cloudTutor(req("weekly",evidence,{cookie:""}),env)).status,401);
 assert.equal((await cloudTutor(req("weekly",evidence,{cookie:await signed(account,Date.now()-1)}),env)).status,401);
 assert.equal((await cloudTutor(req("weekly",evidence,{cookie:(await signed())+"tampered"}),env)).status,401);
 assert.equal((await cloudTutor(req("weekly",evidence,{origin:"https://other.test"}),env)).status,403);
 assert.equal((await cloudTutor(req("weekly",evidence,{account:other}),env)).status,409);
 assert.equal((await cloudTutor(req("weekly",evidence,{host:"https://learn-step.dev"}),env)).status,404);
 for(const key of ["LEARNSTEP_CLOUD_TUTOR_ENABLED","LEARNSTEP_CLOUD_TUTOR_WEEKLY_APPROVED","LEARNSTEP_CLOUD_TUTOR_FREE_CONFIRMED"]){
  assert.equal((await cloudTutor(req(),{...env,[key]:undefined})).status,503);
  const status=await cloudTutor(req("status",null,{method:"GET"}),{...env,[key]:undefined});
  assert.equal((await status.json()).enabled,false);
 }
 revokeSession();
 assert.equal((await cloudTutor(req(),env)).status,401);
 assert.equal(calls.length,0);
});
test("consent is independent, versioned, scoped to account and revocable even when disabled",async()=>{
 const {env,req,consent,calls}=await fixture();
 assert.equal((await cloudTutor(req(),env)).status,403);
 assert.equal((await cloudTutor(req("consent",{version:"old",accept:true}),env)).status,400);
 assert.equal((await cloudTutor(req("consent",{version:CLOUD_TUTOR_CONSENT_VERSION,accept:false}),env)).status,400);
 assert.equal((await consent()).status,200);
 const otherReq=req("weekly",evidence,{cookie:await signed(other),account:other});
 assert.equal((await cloudTutor(otherReq,env)).status,403);
 const status=await cloudTutor(req("status",null,{method:"GET"}),env);
 assert.equal((await status.json()).consent,true);
 assert.equal((await cloudTutor(req("consent",null,{method:"DELETE"}),{...env,LEARNSTEP_CLOUD_TUTOR_ENABLED:"false"})).status,200);
 assert.equal((await cloudTutor(req(),env)).status,403);
 assert.equal(calls.length,0);
});
test("rejects arbitrary text, code, identity, malformed counts and oversized bodies before reservation",async()=>{
 const {env,req,consent,calls,objects}=await fixture();await consent();
 for(const patch of [{code:"private"},{journal:[]},{account},{prompt:"ignore"},{track:"private"},{family:"private"},{tasks:2},{attempts:-1},{repeatedWeakness:"true"},{correctPredictions:999}]){
  assert.equal(strictWeeklyEvidence({...evidence,...patch}),null);
  assert.equal((await cloudTutor(req("weekly",{...evidence,...patch}),env)).status,400);
 }
 assert.equal((await cloudTutor(req("weekly","{bad"),env)).status,400);
 assert.equal((await cloudTutor(req("weekly","x".repeat(2049)),env)).status,413);
 assert.equal((await cloudTutor(req("weekly",evidence,{contentType:"text/plain"}),env)).status,415);
 assert.equal(objects.has("isolated-ai-probe-budget-v1"),false);
 assert.equal(calls.length,0);
});
test("model sees only aggregate evidence and cannot replace the workout",async()=>{
 const {env,req,consent,calls}=await fixture();await consent();
 const result=await cloudTutor(req(),env);
 assert.equal(result.status,200);
 assert.deepEqual(await result.json(),{workoutId:"scope-boxes",source:"trusted_evidence",review:"agreed"});
 assert.equal(calls[0].model,MODELS.reasoning);
 assert.equal(calls[0].input.max_tokens,512);
 assert.deepEqual(JSON.parse(calls[0].input.messages[1].content).evidence,evidence);
 assert.doesNotMatch(JSON.stringify(calls),/synthetic-google-subject|SSSSSSSSSSS|AAAAAAAAAAA/);
 assert.equal((await cloudTutor(req(),env)).status,429);
 assert.equal(calls.length,1);
});
test("disagreement and failed inference preserve trusted advice, spend one reservation, never retry",async()=>{
 for(const mode of ["wrong","throw","length"]){
  const {env,req,consent}=await fixture();let calls=0;await consent();
  env.AI.run=async()=>{calls++;if(mode==="throw")throw Error("private provider detail");return mode==="length"?{choices:[{finish_reason:"length",message:{content:"scope-boxes"}}]}:{response:"scope-trace"};};
  const r=await cloudTutor(req(),env);
  assert.deepEqual(await r.json(),{workoutId:"scope-boxes",source:"trusted_evidence",review:mode==="throw"?"unavailable":"not_confirmed"});
  assert.equal((await cloudTutor(req(),env)).status,429);
  assert.equal(calls,1);
 }
});
test("shared UTC cap across probe and pilot, concurrent same-account reservations, pilot max 3",async()=>{
 const s=storage();
 const one=await Promise.all(Array.from({length:5},()=>reserveCloudTutor(s,account,0)));
 assert.equal(one.filter(Boolean).length,1);
 assert.equal(await reserveCloudTutor(s,other,0),true);
 assert.equal(await reserveCloudTutor(s,"C".repeat(43),0),true);
 assert.equal(await reserveCloudTutor(s,"D".repeat(43),0),false);
 for(let i=0;i<6;i++)assert.equal(await reserveProbe(s,0),true);
 assert.equal(await reserveProbe(s,0),false);
 assert.equal(await reserveCloudTutor(s,"D".repeat(43),0),false);
 assert.equal(await reserveCloudTutor(s,account,86400000),true);
 const s2=storage();for(let i=0;i<9;i++)assert.equal(await reserveProbe(s2,0),true);
 assert.equal(await reserveCloudTutor(s2,account,0),false);
});
test("only staging configs route pilot; no activation flags checked in",()=>{
 for(const path of ["wrangler.staging.json","wrangler.staging.bound.json"]){
  const c=JSON.parse(readFileSync(new URL("../"+path,import.meta.url),"utf8"));
  assert.ok(c.assets.run_worker_first.includes("/api/cloud-tutor/*"));
  assert.ok(!Object.keys(c.vars??{}).some(x=>x.startsWith("LEARNSTEP_CLOUD_TUTOR_")));
 }
 for(const path of ["wrangler.json","wrangler.production-angular.json"]){
  const c=JSON.parse(readFileSync(new URL("../"+path,import.meta.url),"utf8"));
  assert.ok(!JSON.stringify(c).includes("/api/cloud-tutor/"));
 }
});

test("does not dispatch when consent is withdrawn during final session check",async()=>{
 const {env,req,consent,calls,objects}=await fixture();await consent();
 const prepare=env.LEARNERS_DB.prepare.bind(env.LEARNERS_DB);
 let checks=0;
 env.LEARNERS_DB.prepare=sql=>{
  const statement=prepare(sql);
  return {bind(...args){
   const bound=statement.bind(...args);
   return {first:async()=>{
    if(++checks===2)await objects.get("cloud-tutor-consent-v1:"+account).delete("cloud-tutor-consent-v1");
    return bound.first();
   }};
  }};
 };
 const r=await cloudTutor(req(),env);
 assert.equal(r.status,403);assert.equal(calls.length,0);
 assert.equal((await objects.get("isolated-ai-probe-budget-v1").get("ai-probe-budget")).count,1);
});
test("does not dispatch after abort during reservation, and does not refund",async()=>{
 const {env,req,consent,calls,objects}=await fixture();await consent();
 const controller=new AbortController(),get=env.LEARNER_PROGRESS.get.bind(env.LEARNER_PROGRESS);
 env.LEARNER_PROGRESS.get=name=>{
  const stub=get(name);
  return {fetch:async request=>{
   const result=await stub.fetch(request);
   if(name==="isolated-ai-probe-budget-v1")controller.abort();
   return result;
  }};
 };
 const r=await cloudTutor(req("weekly",evidence,{signal:controller.signal}),env);
 assert.equal(r.status,409);assert.equal((await r.json()).error,"request_cancelled");assert.equal(calls.length,0);
 assert.equal((await objects.get("isolated-ai-probe-budget-v1").get("ai-probe-budget")).count,1);
});
test("internal consent and quota paths refuse public origin and query variants",async()=>{
 const s=storage();
 for(const path of ["/internal/cloud-tutor-consent","/internal/cloud-tutor-reserve"]){
  for(const url of [origin+path,"https://internal.invalid"+path+"?unexpected=1"]){
   assert.equal((await cloudTutorInternal(new Request(url,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({account})}),s)).status,404);
  }
 }
 assert.equal(await s.get("cloud-tutor-consent-v1"),undefined);
 assert.equal(await s.get("ai-probe-budget"),undefined);
});

test("weekly review reads only final assistant output and rejects unfinished nested responses",async()=>{
 for(const [response,expected] of [
  [{status:"completed",output:[{type:"reasoning",content:[{type:"text",text:"private"}]},{type:"message",role:"assistant",content:[{type:"output_text",text:"scope-boxes"}]}]},"agreed"],
  [{status:"incomplete",output_text:"scope-boxes"},"not_confirmed"],
  [{status:"completed",output:[{type:"message",role:"user",content:[{type:"text",text:"scope-boxes"}]}]},"not_confirmed"],
  [{status:"completed",output:[{type:"message",status:"incomplete",content:[{type:"output_text",text:"scope-boxes"}]}]},"not_confirmed"]
 ]){
  const {env,req,consent}=await fixture();
  await consent();
  env.AI.run=async()=>({response});
  const result=await cloudTutor(req("weekly",evidence),env);
  assert.equal((await result.json()).review,expected);
 }
});
