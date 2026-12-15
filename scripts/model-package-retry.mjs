// Bounded backoff for Hub responses, without logging signed download URLs.
import {setTimeout as sleep} from "node:timers/promises";
export function retryDelay(header,attempt,now=Date.now()){
 const fallback=Math.min(60000,5000*2**attempt);
 if(typeof header!=="string"||!header.trim())return fallback;
 const seconds=Number(header);
 const wait=Number.isFinite(seconds)?seconds*1000:Date.parse(header)-now;
 return Number.isFinite(wait)?Math.min(120000,Math.max(fallback,wait)):fallback;
}
export function requireHttp(response,label){
 if(response.status===200)return;
 const e=new Error(label+" HTTP "+response.status);
 e.status=response.status;
 e.retryable=[408,425,429,500,502,503,504].includes(response.status);
 e.retryAfter=response.headers.get("retry-after");
 throw e;
}
// Hub rate limits reset on five-minute windows. Use one bounded full-window
// retry without a header, respect a valid Retry-After, and never hammer the Hub.
export function rateLimitDelay(header,now=Date.now()){
 if(typeof header!=="string"||!header.trim())return 305000;
 const seconds=Number(header);
 const wait=Number.isFinite(seconds)?seconds*1000:Date.parse(header)-now;
 if(!Number.isFinite(wait)||wait<=0)return 305000;
 return wait>305000?null:Math.max(5000,wait);
}
export function hubBuildHeaders(url,token=process.env.HF_TOKEN){
 const target=new URL(url);
 if(target.origin!=="https://huggingface.co"||target.username||target.password)throw Error("Unexpected Hub build origin");
 const headers={"Accept-Encoding":"identity"};
 if(typeof token==="string"&&token.trim())headers.Authorization="Bearer "+token.trim();
 return headers;
}
export async function retryPackage(operation,{profile="model",delay=sleep,attempts=4,rateBudget={remaining:1}}={}){
 let last;
 for(let i=0;i<attempts;i++){
  try{return await operation();}catch(error){
   last=error;
   if(error?.retryable===false||i===attempts-1)throw error;
   let wait;
   if(error?.status===429){
    wait=rateLimitDelay(error.retryAfter);
    if(rateBudget.remaining<=0||wait===null)throw error;
    rateBudget.remaining--;
   }else wait=retryDelay(error?.retryAfter,i);
   console.warn("Model package retry",profile,i+1,error?.name||"Error","wait ms",wait);
   await delay(wait);
  }
 }
 throw last;
}
