// Staging pilot, default off. The checked workout always remains authoritative.
import {authenticatedTutorAccount} from "./account-cloud-worker.js";
import {AI_DAILY_REQUEST_LIMIT,MODELS,extractProbeText} from "./cloudflare-ai-probe.js";
import {cloudWeeklyEvidence,chooseTrustedWorkout,weeklyWorkoutIds} from "./hybrid-tutor-policy.js";
export const CLOUD_TUTOR_CONSENT_VERSION="weekly-aggregates-v1";
const ORIGIN="https://learnstep-staging.ahmed-esssam-ashour.workers.dev";
const API="/api/cloud-tutor/v1",CONSENT="/internal/cloud-tutor-consent",RESERVE="/internal/cloud-tutor-reserve";
const ACCOUNT=/^[A-Za-z0-9_-]{43}$/;
const SHARED="ai-probe-budget",PILOT="cloud-tutor-weekly-budget-v1",CONSENT_KEY="cloud-tutor-consent-v1";
const PILOT_LIMIT=3,MAX_BODY=2048;
const json=(value,status=200)=>Response.json(value,{status,headers:{"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff"}});
const enabled=env=>env.LEARNSTEP_CLOUD_TUTOR_ENABLED==="true"&&env.LEARNSTEP_CLOUD_TUTOR_WEEKLY_APPROVED==="true"&&env.LEARNSTEP_CLOUD_TUTOR_FREE_CONFIRMED==="true"&&typeof env.AI?.run==="function"&&!!env.LEARNER_PROGRESS;
function exactKeys(value,keys){
 return !!value&&typeof value==="object"&&!Array.isArray(value)&&Object.keys(value).length===keys.length&&keys.every(k=>Object.hasOwn(value,k));
}
async function readJson(request){
 if(!/^application\/json(?:\s*;|$)/i.test(request.headers.get("Content-Type")||""))return {status:415};
 const length=request.headers.get("Content-Length");
 if(length!==null&&(!/^\d+$/.test(length)||Number(length)>MAX_BODY))return {status:413};
 if(!request.body)return {status:400};
 const reader=request.body.getReader(),decoder=new TextDecoder("utf-8",{fatal:true});let size=0,text="";
 try{
  for(;;){
   const {value,done}=await reader.read();if(done)break;
   size+=value.byteLength;if(size>MAX_BODY){void reader.cancel().catch(()=>{});return {status:413};}
   text+=decoder.decode(value,{stream:true});
  }
  text+=decoder.decode();
  return {value:JSON.parse(text)};
 }catch{return {status:400};}
 finally{reader.releaseLock();}
}
const evidenceKeys=["purpose","track","family","attempts","tasks","firstPass","passedTasks","recovered","unresolved","hints","predictions","correctPredictions","repeatedWeakness"];
export function strictWeeklyEvidence(input){
 if(!exactKeys(input,evidenceKeys)||input.purpose!=="weekly"||typeof input.repeatedWeakness!=="boolean"||!Number.isInteger(input.tasks)||input.tasks<3)return null;
 // Client-reported aggregates are not independently verified against D1.
 return cloudWeeklyEvidence({...input,enough:true});
}
// Share the existing probe object's daily reservation key. Atomic across both routes.
export async function reserveCloudTutor(storage,account,now=Date.now()){
 if(typeof account!=="string"||!ACCOUNT.test(account))return false;
 const day=new Date(now).toISOString().slice(0,10);
 return storage.transaction(async tx=>{
  const shared=await tx.get(SHARED),prior=await tx.get(PILOT);
  const count=shared?.day===day?shared.count:0,accounts=prior?.day===day?prior.accounts:[];
  if(!Number.isInteger(count)||count<0||count>=AI_DAILY_REQUEST_LIMIT||!Array.isArray(accounts)||accounts.length>=PILOT_LIMIT||accounts.some(x=>typeof x!=="string"||!ACCOUNT.test(x))||new Set(accounts).size!==accounts.length||accounts.length>count||accounts.includes(account))return false;
  await tx.put(SHARED,{day,count:count+1});
  await tx.put(PILOT,{day,accounts:[...accounts,account]});
  return true;
 });
}
// Only staging Worker stub calls can reach these internal paths.
export async function cloudTutorInternal(request,storage){
 const url=new URL(request.url);
 if(![CONSENT,RESERVE].includes(url.pathname))return null;
 if(url.origin!=="https://internal.invalid"||url.search)return json({error:"not_found"},404);
 if(url.pathname===CONSENT){
  if(request.method==="GET")return json({consent:(await storage.get(CONSENT_KEY))?.version===CLOUD_TUTOR_CONSENT_VERSION});
  if(request.method==="DELETE"){await storage.delete(CONSENT_KEY);return json({consent:false});}
  if(request.method!=="POST")return json({error:"method"},405);
  const parsed=await readJson(request);
  if(parsed.status||!exactKeys(parsed.value,["version","accept"])||parsed.value.version!==CLOUD_TUTOR_CONSENT_VERSION||parsed.value.accept!==true)return json({error:"invalid_consent"},parsed.status||400);
  await storage.put(CONSENT_KEY,{version:CLOUD_TUTOR_CONSENT_VERSION,acceptedAt:Date.now()});
  return json({consent:true});
 }
 if(request.method!=="POST")return json({error:"method"},405);
 const parsed=await readJson(request);
 if(parsed.status||!exactKeys(parsed.value,["account"])||typeof parsed.value.account!=="string"||!ACCOUNT.test(parsed.value.account))return json({error:"invalid_reservation"},parsed.status||400);
 return new Response(null,{status:await reserveCloudTutor(storage,parsed.value.account)?200:429,headers:{"Cache-Control":"no-store"}});
}
function internal(stub,path,method,body){
 return stub.fetch(new Request("https://internal.invalid"+path,{method,...(body===undefined?{}:{headers:{"Content-Type":"application/json"},body:JSON.stringify(body)})}));
}
async function hasConsent(stub){
 const r=await internal(stub,CONSENT,"GET");
 if(!r.ok)throw Error("consent_unavailable");
 return (await r.json()).consent===true;
}
function fullReview(result,expected){
 const finish=result?.choices?.[0]?.finish_reason??result?.response?.choices?.[0]?.finish_reason??result?.status;
 if(finish&&!["stop","completed"].includes(finish))return "not_confirmed";
 return extractProbeText(result)===expected?"agreed":"not_confirmed";
}
export async function cloudTutor(request,env){
 const url=new URL(request.url),path=url.pathname;
 if(url.origin!==ORIGIN||env.ACCOUNT_ORIGIN!==ORIGIN||url.search||![API+"/status",API+"/consent",API+"/weekly"].includes(path))return json({error:"not_found"},404);
 const method=request.method,origin=request.headers.get("Origin");
 if((origin&&origin!==ORIGIN)||(method!=="GET"&&origin!==ORIGIN))return json({error:"origin"},403);
 if(path===API+"/status"?method!=="GET":path===API+"/consent"?!["POST","DELETE"].includes(method):method!=="POST")return json({error:"method"},405);
 let account;
 try{account=await authenticatedTutorAccount(request,env);}catch{return json({error:"unavailable"},503);}
 if(!account)return json({error:"login_required"},401);
 if(request.headers.get("X-Learnstep-Account")!==account)return json({error:"account_changed"},409);
 const available=enabled(env);
 if(path!==API+"/status"&&method!=="DELETE"&&!available)return json({error:"cloud_tutor_disabled"},503);
 if(!env.LEARNER_PROGRESS)return json({error:"unavailable"},503);
 try{
  const consent=env.LEARNER_PROGRESS.get(env.LEARNER_PROGRESS.idFromName("cloud-tutor-consent-v1:"+account));
  if(path===API+"/status")return json({enabled:available,consent:await hasConsent(consent),consentVersion:CLOUD_TUTOR_CONSENT_VERSION,dailyAccountLimit:1,dailyPilotLimit:PILOT_LIMIT,sharedRequestLimit:AI_DAILY_REQUEST_LIMIT});
  if(path===API+"/consent"){
   if(method==="DELETE"){
    const r=await internal(consent,CONSENT,"DELETE");if(!r.ok)throw Error("consent");
    return json({consent:false,consentVersion:CLOUD_TUTOR_CONSENT_VERSION});
   }
   const parsed=await readJson(request);
   if(parsed.status)return json({error:"invalid_body"},parsed.status);
   if(!exactKeys(parsed.value,["version","accept"])||parsed.value.version!==CLOUD_TUTOR_CONSENT_VERSION||parsed.value.accept!==true)return json({error:"invalid_consent"},400);
   const r=await internal(consent,CONSENT,"POST",parsed.value);if(!r.ok)throw Error("consent");
   return json({consent:true,consentVersion:CLOUD_TUTOR_CONSENT_VERSION});
  }
  const parsed=await readJson(request);
  if(parsed.status)return json({error:"invalid_body"},parsed.status);
  const evidence=strictWeeklyEvidence(parsed.value);
  if(!evidence)return json({error:"invalid_evidence"},400);
  if(!await hasConsent(consent))return json({error:"consent_required"},403);
  const ids=weeklyWorkoutIds(evidence.family);
  const chosen=chooseTrustedWorkout({...evidence,enough:true},ids.map(id=>({id})));
  if(!chosen)return json({error:"invalid_evidence"},400);
  if(request.signal.aborted)return json({error:"request_cancelled"},409);
  const budget=env.LEARNER_PROGRESS.get(env.LEARNER_PROGRESS.idFromName("isolated-ai-probe-budget-v1"));
  const reserved=await internal(budget,RESERVE,"POST",{account});
  if(reserved.status===429)return json({error:"quota_exhausted",workoutId:chosen.id,source:"trusted_evidence"},429);
  if(reserved.status!==200)throw Error("budget");
  // Recheck consent after D1 session lookup, immediately before dispatch.
  if(request.signal.aborted)return json({error:"request_cancelled"},409);
  if(await authenticatedTutorAccount(request,env)!==account)return json({error:"login_required"},401);
  if(!await hasConsent(consent))return json({error:"consent_required"},403);
  if(request.signal.aborted)return json({error:"request_cancelled"},409);
  if(!enabled(env))return json({error:"cloud_tutor_disabled"},503);
  let review="unavailable";
  try{
   const result=await env.AI.run(MODELS.reasoning,{messages:[
    {role:"system",content:"Review a five-minute programming workout using only aggregate practice counts. Select exactly one provided workout ID; output only the ID. Do not infer personal traits or write code."},
    {role:"user",content:JSON.stringify({evidence,workoutIds:ids})}
   ],stream:false,max_tokens:512});
   review=fullReview(result,chosen.id);
  }catch{/* no retries or raw provider errors */}
  return json({workoutId:chosen.id,source:"trusted_evidence",review});
 }catch{return json({error:"unavailable"},503);}
}
