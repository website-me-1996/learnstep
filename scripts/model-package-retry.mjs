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
 e.retryable=[408,425,429,500,502,503,504].includes(response.status);
 e.retryAfter=response.headers.get("retry-after");
 throw e;
}
export async function retryPackage(operation,{profile="model",delay=sleep,attempts=4}={}){
 let last;
 for(let i=0;i<attempts;i++){
  try{return await operation();}catch(error){
   last=error;
   if(error?.retryable===false||i===attempts-1)throw error;
   const wait=retryDelay(error?.retryAfter,i);
   console.warn("Model package retry",profile,i+1,error?.name||"Error","wait ms",wait);
   await delay(wait);
  }
 }
 throw last;
}
