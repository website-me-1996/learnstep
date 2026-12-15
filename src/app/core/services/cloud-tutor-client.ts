import {cloudWeeklyEvidence, CloudWeeklyEvidence} from "../../../../hybrid-tutor-policy.js";
import {WeeklyCoachingSummary} from "../../shared/models/learner-progress";

export const CLOUD_TUTOR_ORIGIN="https://learnstep-staging.ahmed-esssam-ashour.workers.dev";
export const CLOUD_TUTOR_VERSION="weekly-aggregates-v1";
export type CloudTutorStatus={enabled:boolean;consent:boolean;consentVersion:string;dailyAccountLimit:number;dailyPilotLimit:number;sharedRequestLimit:number};
export type CloudReview="agreed"|"not_confirmed"|"unavailable";
export class CloudTutorError extends Error {
  constructor(readonly status:number){super("cloud_tutor_"+status);}
}
export function buildCloudWeeklyRequest(summary:WeeklyCoachingSummary|null):CloudWeeklyEvidence|null {
 if(!summary?.enough||!summary.focus||summary.tasks<3||summary.plan.length!==3)return null;
 // The shared allowlist creates a fresh object; no learner journal, code, name,
 // concept text, account identifier or arbitrary extra property is serialized.
 return cloudWeeklyEvidence({...summary,track:summary.focus.track,family:summary.focus.family});
}
export function parseCloudTutorStatus(value:unknown):CloudTutorStatus|null {
 const v=value as CloudTutorStatus|null;
 if(!v||typeof v.enabled!=="boolean"||typeof v.consent!=="boolean"||v.consentVersion!==CLOUD_TUTOR_VERSION||
   ![v.dailyAccountLimit,v.dailyPilotLimit,v.sharedRequestLimit].every(x=>Number.isSafeInteger(x)&&x>0)||
   v.dailyAccountLimit>v.dailyPilotLimit||v.dailyPilotLimit>v.sharedRequestLimit)return null;
 return {enabled:v.enabled,consent:v.consent,consentVersion:v.consentVersion,dailyAccountLimit:v.dailyAccountLimit,dailyPilotLimit:v.dailyPilotLimit,sharedRequestLimit:v.sharedRequestLimit};
}
export function parseCloudReview(value:unknown,expected:string):CloudReview|null {
 const v=value as {source?:unknown;workoutId?:unknown;review?:unknown}|null;
 return v?.source==="trusted_evidence"&&v.workoutId===expected&&
  (v.review==="agreed"||v.review==="not_confirmed"||v.review==="unavailable")?v.review:null;
}
// Same-origin only, no automatic retries, no redirect following, no implicit requests.
export async function cloudTutorRequest(account:string,action:"status"|"accept"|"revoke"|"weekly",signal:AbortSignal,evidence?:CloudWeeklyEvidence):Promise<unknown>{
 if(globalThis.location?.origin!==CLOUD_TUTOR_ORIGIN||!navigator.onLine||!(/^[A-Za-z0-9_-]{43}$/).test(account)||signal.aborted)throw new CloudTutorError(0);
 const path=action==="status"?"status":action==="weekly"?"weekly":"consent";
 const method=action==="status"?"GET":action==="revoke"?"DELETE":"POST";
 const headers:Record<string,string>={"X-Learnstep-Account":account};
 let body:string|undefined;
 if(action==="accept")body=JSON.stringify({version:CLOUD_TUTOR_VERSION,accept:true});
 if(action==="weekly"){
   const checked=evidence&&cloudWeeklyEvidence({...evidence,enough:true});
   if(!checked||checked.tasks<3)throw new CloudTutorError(400);
   body=JSON.stringify(checked);
 }
 if(body!==undefined)headers["Content-Type"]="application/json";
 const response=await fetch("/api/cloud-tutor/v1/"+path,{method,headers,body,credentials:"same-origin",cache:"no-store",redirect:"error",signal});
 if(!response.ok)throw new CloudTutorError(response.status);
 return response.json();
}
