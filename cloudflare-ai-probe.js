// Staging-only, operator-controlled synthetic evaluation. Never accepts learner code.
export const MODELS=Object.freeze({
 review:"@cf/openai/gpt-oss-20b",
 arabic:"@cf/qwen/qwen3.8-27b",
 reasoning:"@cf/openai/gpt-oss-120b"
});
export const FIXTURES=Object.freeze({
 loop:"حلقة JavaScript تصل إلى فهرس يساوي length، وهو خارج حدود المصفوفة. اشرح سبب الخطأ دون كتابة الحل.",
 sql:"استعلام SQL يستخدم مفتاحًا مختلفًا عن DepartmentID لربط جدول الطلاب بالأقسام. وضح كيف يتتبع المتعلم العلاقة دون كتابة الاستعلام.",
 names:"أظهر سجل تدريبي اصطناعي على مدار 12 يومًا أخطاء أسماء وأنواع في 4 خطوات مختلفة ونجاحًا بعد التصحيح في خطوتين. اقترح تمرينًا واحدًا مدته خمس دقائق؛ لا تستنتج صفات شخصية."
});
const ORIGIN="https://learnstep-staging.ahmed-esssam-ashour.workers.dev";
const DAILY_LIMIT=9;
const response=(body,status=200)=>Response.json(body,{status,headers:{"Cache-Control":"no-store","X-Content-Type-Options":"nosniff"}});
export async function reserveProbe(storage,now=Date.now()){
 const day=new Date(now).toISOString().slice(0,10);
 return storage.transaction(async tx=>{
  const prior=await tx.get("ai-probe-budget");
  const count=prior?.day===day?prior.count:0;
  if(!Number.isInteger(count)||count<0||count>=DAILY_LIMIT)return false;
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
export function extractProbeText(result){
 const value=result?.choices?.[0]?.message?.content??result?.response??result?.output_text??result?.output?.flatMap?.(item=>item.type==="message"?(item.content??[]).filter(c=>c.type==="output_text").map(c=>c.text):[]).join("\n");
 return typeof value==="string"?value.trim().slice(0,2500):"";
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
 try{
  const result=await env.AI.run(MODELS[role],{messages:[{role:"system",content:"أنت مدرس برمجة للمبتدئين. اكتب ردًا عربيًا واضحًا من جملتين أو ثلاث، حافظ على الأسماء البرمجية، لا تخترع معلومات ولا تكشف الحل الكامل."},{role:"user",content:FIXTURES[fixture]}],stream:false,max_tokens:512});
  const text=extractProbeText(result);
  if(!text)return response({error:"empty_model_response",model:MODELS[role]},502);
  const usage=result?.usage;
  return response({model:MODELS[role],fixture,text,ms:Date.now()-start,usage:usage?{input:usage.prompt_tokens??usage.input_tokens??null,output:usage.completion_tokens??usage.output_tokens??null,total:usage.total_tokens??null}:null});
 }catch{return response({error:"inference_unavailable",model:MODELS[role]},503);}
}
