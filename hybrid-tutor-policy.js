import {ADVANCED_TUTOR_RELEASED} from "./tutor-models.js";
// Pure preflight policy. No fetch, model loading, storage, secrets or account mutation.
// The caller must display the checked lesson/validator result immediately.
// Cloud candidates remain disabled until independent QA and server gates exist.
const LOCAL_ROLES=Object.freeze({
 light:["hint","benefit"],
 balanced:["hint","error","explain","detail","weekly","benefit"],
 advanced:["error","explain","detail","weekly"]
});
const CLOUD_ROLE=Object.freeze({hint:"arabic",error:"arabic",explain:"arabic",detail:"reasoning",weekly:"reasoning",review:"review"});
const TRACKS=new Set(["html","css","js","database","csharp","angular"]);
const FAMILIES=new Set(["syntax","scope","output","concept","transfer"]);
const COUNTS=["attempts","tasks","firstPass","passedTasks","recovered","unresolved","hints","predictions","correctPredictions"];
const has=(object,key)=>Object.hasOwn(object,key);
export function planTutorRoute(input={}){
 const {purpose,stage,localProfile,localReady,localApproved=false,explicitCloud=false,cloudConsent=false,online=false,cloudEnabled=false,approvedCloudRoles=[]}=input;
 const candidates=[];
 if(localReady===true&&localApproved===true&&has(LOCAL_ROLES,localProfile)&&(localProfile!=="advanced"||ADVANCED_TUTOR_RELEASED)&&
   (LOCAL_ROLES[localProfile].includes(purpose)||(localProfile==="advanced"&&purpose==="hint"&&stage===2))){
  candidates.push({source:"local",profile:localProfile,requires:"semantic_review"});
 }
 const role=has(CLOUD_ROLE,purpose)?CLOUD_ROLE[purpose]:null;
 if(role&&explicitCloud===true&&cloudConsent===true&&online===true&&cloudEnabled===true&&Array.isArray(approvedCloudRoles)&&approvedCloudRoles.includes(role)){
  candidates.push({source:"cloud",role,requires:"server_auth_consent_quota_and_semantic_review",maxAttempts:1});
 }
 return {immediate:"trusted_lesson",candidates,finalFallback:"trusted_lesson",automaticDownloads:false,automaticCloudRetries:false};
}
// Whitelist aggregate evidence only. Do not spread input; arbitrary fields,
// identifiers, journals and code cannot escape through this builder.
export function cloudWeeklyEvidence(input){
 if(!input||!TRACKS.has(input.track)||!FAMILIES.has(input.family)||input.enough!==true)return null;
 const counts={};
 for(const key of COUNTS){
  const value=input[key];
  if(!Number.isSafeInteger(value)||value<0||value>10000)return null;
  counts[key]=value;
 }
 if(counts.tasks>counts.attempts||counts.firstPass>counts.passedTasks||counts.passedTasks>counts.tasks||
    counts.recovered>counts.passedTasks||counts.unresolved>counts.tasks||
    counts.correctPredictions>counts.predictions)return null;
 return {purpose:"weekly",track:input.track,family:input.family,...counts,repeatedWeakness:input.repeatedWeakness===true};
}
// Stable workout IDs correspond to curated teaching approaches, not option positions.
// This intentionally ignores model scores: observed first-option bias is not evidence.
const WORKOUTS=Object.freeze({
 syntax:["syntax-delimiter","syntax-compare","syntax-recall"],
 scope:["scope-trace","scope-boxes","scope-check"],
 output:["output-predict","output-trace","output-change"],
 concept:["concept-example","concept-predict","concept-compare"],
 transfer:["transfer-change","transfer-explain","transfer-experiment"]
});
export function weeklyWorkoutIds(family){return [...(has(WORKOUTS,family)?WORKOUTS[family]:WORKOUTS.transfer)];}
export function chooseTrustedWorkout(evidence,options){
 if(!evidence||evidence.enough!==true||!FAMILIES.has(evidence.family)||!Array.isArray(options)||options.length!==3)return null;
 const ids=weeklyWorkoutIds(evidence.family);
 if(new Set(options.map(x=>x?.id)).size!==3||!ids.every(id=>options.some(x=>x?.id===id)))return null;
 for(const key of COUNTS)if(!Number.isSafeInteger(evidence[key])||evidence[key]<0)return null;
 const predictionWeak=evidence.predictions>=3&&evidence.correctPredictions*2<evidence.predictions;
 const unresolved=evidence.unresolved>0;
 const repeated=evidence.repeatedWeakness===true;
 let preferred=ids[0],reason="direct_foundation";
 switch(evidence.family){
  case "syntax":
   if(repeated&&unresolved){preferred="syntax-compare";reason="repeated_unresolved";}
   else if(!unresolved&&evidence.recovered>0){preferred="syntax-recall";reason="practice_after_recovery";}
   break;
  case "scope":
   if(repeated&&unresolved){preferred="scope-boxes";reason="visualize_name_type_value";}
   else if(unresolved){preferred="scope-check";reason="inspect_one_name";}
   break;
  case "output":
   if(predictionWeak){preferred="output-predict";reason="low_prediction_accuracy";}
   else if(unresolved){preferred="output-trace";reason="trace_unresolved_output";}
   else if(evidence.recovered>0){preferred="output-change";reason="practice_after_recovery";}
   break;
  case "concept":
   if(predictionWeak){preferred="concept-predict";reason="low_prediction_accuracy";}
   else if(repeated&&unresolved){preferred="concept-compare";reason="compare_outcomes";}
   break;
  case "transfer":
   if(!unresolved&&evidence.recovered>0){preferred="transfer-experiment";reason="practice_after_recovery";}
   break;
 }
 return {id:preferred,index:options.findIndex(x=>x.id===preferred),reason,source:"trusted_evidence",minutes:5};
}
