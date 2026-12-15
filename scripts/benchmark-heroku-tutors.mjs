// Owner-run synthetic evaluation only. No browser keys, public endpoint,
 // actual learner records, background jobs or automatic paid calls.
import {readFile} from "node:fs/promises";
import {groundedMessages} from "../tutor-grounded-prompt.js";
import {cleanGeneratedHint} from "../src/app/core/services/generated-hint.ts";
export const models=Object.freeze(["gpt-oss-120b","claude-4-5-haiku"]);
export function config(env=process.env){
 if(env.LEARNSTEP_ALLOW_PAID_AI!=="true")throw Error("Paid inference disabled; explicit owner approval required.");
 const url=new URL(env.INFERENCE_URL||"");
 if(url.protocol!=="https:"||!["us.inference.heroku.com","eu.inference.heroku.com"].includes(url.hostname)||url.username||url.password||url.port||url.search||url.hash||url.pathname!=="/")throw Error("Expected official Heroku inference origin");
 if(!env.INFERENCE_KEY)throw Error("Missing server-side INFERENCE_KEY");
 return {url:url.origin,key:env.INFERENCE_KEY};
}
export async function evaluateModel(model,fixture,settings,fetcher=fetch){
 if(!models.includes(model))throw Error("Unsupported model");
 const messages=groundedMessages({language:"ar",verifiedDiagnostic:fixture.ar,options:[fixture.ar]},0);
 const response=await fetcher(settings.url+"/v1/chat/completions",{method:"POST",redirect:"error",signal:AbortSignal.timeout(25000),headers:{"Authorization":"Bearer "+settings.key,"Content-Type":"application/json"},body:JSON.stringify({model,messages,max_tokens:256,stream:false,temperature:0})});
 if(!response.ok)throw Error("Inference HTTP "+response.status);
 const result=await response.json();
 const raw=result.choices?.[0]?.message?.content;
 const accepted=cleanGeneratedHint(raw,"ar",fixture.ar);
 return {model,id:fixture.id,raw:typeof raw==="string"?raw.slice(0,1200):null,accepted,usage:result.usage??null};
}
if(process.argv[1]&&new URL("file://"+process.argv[1]).href===import.meta.url){
 const settings=config();
 const cases=JSON.parse(await readFile(new URL("./local-hint-quality-final-ar.json",import.meta.url),"utf8"));
 // Exactly twelve requests at most, stop on first provider error, no retries.
 for(const model of models)for(const fixture of cases.slice(0,6))console.log(JSON.stringify(await evaluateModel(model,fixture,settings)));
}
