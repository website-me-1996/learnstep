// Staging-only, operator-controlled synthetic evaluation. Never accepts learner code.
import {CASES,candidateIssues} from "./cloudflare-ai-probe-cases.js";
export const MODELS=Object.freeze({
 review:"@cf/openai/gpt-oss-20b",
 arabic:"@cf/qwen/qwen3.8-27b",
 reasoning:"@cf/openai/gpt-oss-120b"
});
export const FIXTURES=Object.freeze(Object.fromEntries(Object.entries(CASES).map(([key,value])=>[key,value.prompt])));
const ORIGIN="https://learnstep-staging.ahmed-esssam-ashour.workers.dev";
export const AI_DAILY_REQUEST_LIMIT=9;
const response=(body,status=200)=>Response.json(body,{status,headers:{"Cache-Control":"no-store","X-Content-Type-Options":"nosniff"}});
export async function reserveProbe(storage,now=Date.now()){
 const day=new Date(now).toISOString().slice(0,10);
 return storage.transaction(async tx=>{
  const prior=await tx.get("ai-probe-budget");
  const count=prior?.day===day?prior.count:0;
  if(!Number.isInteger(count)||count<0||count>=AI_DAILY_REQUEST_LIMIT)return false;
  await tx.put("ai-probe-budget",{day,count:count+1});
  return true;
 });
}
async function equalSecret(a,b){
 if(typeof a!=="string"||typeof b!=="string"||b.length<32||a.length>256)return false;
 const encoder=new TextEncoder();
 const [x,y]=await Promise.all([a,b].map(v=>crypto.subtle.digest("SHA-256",encoder.encode(v))));
 let diff=0;const u=new Uint8Array(x),v=new Uint8Array(y);
 for(let i=0;i<u.length;i++)diff|=u[i]^v[i];
 return diff===0;
}
// Extract final answer fields, never reasoning fields.
function finalText(value){
 if(typeof value==="string")return value.trim();
 if(Array.isArray(value))return value.filter(x=>x?.type==="text"||x?.type==="output_text").map(x=>typeof x.text==="string"?x.text:"").join("\n").trim();
 return "";
}
function messageText(message){
 if(message?.role!=null&&message.role!=="assistant")return "";
 return finalText(message?.content);
}
function outputText(output){
 if(!Array.isArray(output))return "";
 return output.filter(item=>item?.type==="message").map(messageText).filter(Boolean).join("\n");
}
export function extractProbeText(result){
 for(const envelope of [result,result?.response]){
  const text=messageText(envelope?.choices?.[0]?.message)||finalText(envelope?.response)||
   finalText(envelope?.output_text)||outputText(envelope?.output);
  if(text)return text.slice(0,2500);
 }
 return "";
}
function usageOf(result){
 const u=result?.usage??result?.response?.usage;
 if(!u)return null;
 const count=x=>Number.isFinite(x)&&x>=0?x:null;
 return {input:count(u.prompt_tokens??u.input_tokens),output:count(u.completion_tokens??u.output_tokens),total:count(u.total_tokens)};
}
export function finishOf(result){
 const states=[];
 for(const envelope of [result,result?.response]){
  states.push(envelope?.choices?.[0]?.finish_reason,envelope?.status);
  if(Array.isArray(envelope?.output)){
   for(const item of envelope.output)if(item?.type==="message")states.push(item.status);
  }
 }
 // A nested truncation takes precedence over an outer success.
 const failure=states.find(value=>value!=null&&value!=="stop"&&value!=="completed");
 if(failure!=null)return ["length","content_filter","tool_calls","incomplete","failed"].includes(failure)?failure:"failed";
 return states.find(Boolean)??null;
}
// Some HTTP runtimes represent an empty POST as a zero-byte stream rather
// than null. Read only until the first nonempty chunk; never buffer a body.
async function emptyRequestBody(request){
 const length=request.headers.get("Content-Length");
 if(length!==null&&!/^0+$/.test(length))return false;
 if(request.body===null)return true;
 const reader=request.body.getReader();
 try{
  for(;;){
   const {done,value}=await reader.read();
   if(done)return true;
   if(value?.byteLength){void reader.cancel().catch(()=>{});return false;}
  }
 }catch{return false;}
 finally{reader.releaseLock();}
}
export async function aiProbe(request,env){
 const url=new URL(request.url);
 if(url.origin!==ORIGIN||env.ACCOUNT_ORIGIN!==ORIGIN||url.pathname!=="/api/ai-probe/v1")return response({error:"not_found"},404);
 if(request.method!=="POST")return response({error:"method"},405);
 if(!env.AI_PROBE_SECRET||!await equalSecret(request.headers.get("X-AI-Probe-Secret"),env.AI_PROBE_SECRET))return response({error:"not_found"},404);
 if(!env.AI?.run||!env.LEARNER_PROGRESS)return response({error:"binding_unavailable"},503);
 // No request body and no arbitrary prompts; only two bounded query selectors.
 if(!await emptyRequestBody(request))return response({error:"body_not_allowed"},400);
 const role=url.searchParams.get("role"),fixture=url.searchParams.get("fixture");
 if([...url.searchParams.keys()].length!==2||!Object.hasOwn(MODELS,role)||!Object.hasOwn(FIXTURES,fixture))return response({error:"invalid_case"},400);
 try{
  const budget=env.LEARNER_PROGRESS.get(env.LEARNER_PROGRESS.idFromName("isolated-ai-probe-budget-v1"));
  const reserved=await budget.fetch(new Request("https://internal.invalid/internal/ai-probe-reserve",{method:"POST"}));
  if(reserved.status!==200)return response({error:"probe_limit_or_unavailable"},429);
 }catch{return response({error:"budget_unavailable"},503);}
 const start=Date.now();
 let result;
 try{
  result=await env.AI.run(MODELS[role],{messages:[{role:"system",content:"أنت مساعد تعليمي. اتبع المهمة المحددة فقط. استخدم المعطيات والأسماء المذكورة حصراً. اكتب جملتين قصيرتين بالعربية: توضيح ثم خطوة عملية واحدة. لا تكتب الحل المصحح ولا تضف تشخيصاً شخصياً أو أسماء جديدة. أخرج النص النهائي فقط."},{role:"user",content:FIXTURES[fixture]}],stream:false,max_tokens:512});
 }catch{
  return response({model:MODELS[role],fixture,text:CASES[fixture].fallback,source:"trusted_fallback",candidate:null,assessment:{status:"inference_failed",issues:["inference_unavailable"]},ms:Date.now()-start,usage:null,finish:null});
 }
 const candidate=extractProbeText(result);
 const issues=candidateIssues(fixture,candidate),finish=finishOf(result);
 if(finish&&finish!=="stop"&&finish!=="completed")issues.push("incomplete_or_filtered");
 // Passing heuristic checks is not proof of semantic correctness.
 // The draft remains operator-only; text is always the trusted fixture.
 return response({model:MODELS[role],fixture,text:CASES[fixture].fallback,source:"trusted_fixture",candidate:candidate||null,assessment:{status:!candidate?"empty":issues.length?"rejected":"needs_manual_review",issues},ms:Date.now()-start,usage:usageOf(result),finish});
}
