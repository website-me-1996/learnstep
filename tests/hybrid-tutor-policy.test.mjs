import test from "node:test";
import assert from "node:assert/strict";
import {planTutorRoute,cloudWeeklyEvidence,weeklyWorkoutIds,chooseTrustedWorkout} from "../hybrid-tutor-policy.js";
const evidence={enough:true,track:"js",family:"scope",attempts:12,tasks:8,firstPass:2,passedTasks:4,recovered:2,unresolved:4,hints:3,predictions:4,correctPredictions:1,repeatedWeakness:true};
test("default route is checked lesson only, no cloud or implicit loading",()=>{
 assert.deepEqual(planTutorRoute(),{immediate:"trusted_lesson",candidates:[],finalFallback:"trusted_lesson",automaticDownloads:false,automaticCloudRetries:false});
 assert.deepEqual(planTutorRoute({purpose:"error",localProfile:"balanced",localReady:true}).candidates,[]);
});
test("local roles allow one already-ready approved profile, not another download",()=>{
 for(const [profile,purpose,stage,count] of [["light","hint",1,1],["light","weekly",1,0],["balanced","weekly",1,1],["advanced","hint",1,0],["advanced","hint",2,1],["advanced","weekly",1,1]]){
  const r=planTutorRoute({purpose,stage,localProfile:profile,localReady:true,localApproved:true});
  assert.equal(r.candidates.length,count);
  if(count)assert.equal(r.candidates[0].profile,profile);
  assert.equal(r.automaticDownloads,false);
 }
 assert.equal(planTutorRoute({purpose:"error",localProfile:"advanced",localReady:false,localApproved:true}).candidates.length,0);
});
test("cloud requires every gate and an approved exact role; never auto-retry",()=>{
 const allowed={purpose:"weekly",explicitCloud:true,cloudConsent:true,online:true,cloudEnabled:true,approvedCloudRoles:["reasoning"]};
 for(const key of ["explicitCloud","cloudConsent","online","cloudEnabled"])assert.deepEqual(planTutorRoute({...allowed,[key]:false}).candidates,[]);
 assert.deepEqual(planTutorRoute({...allowed,approvedCloudRoles:["arabic"]}).candidates,[]);
 const route=planTutorRoute(allowed);
 assert.deepEqual(route.candidates,[{source:"cloud",role:"reasoning",requires:"server_auth_consent_quota_and_semantic_review",maxAttempts:1}]);
 assert.equal(route.automaticCloudRetries,false);
 assert.equal(route.finalFallback,"trusted_lesson");
});
test("cloud weekly builder discards all non-allowlisted fields and invalid counts",()=>{
 const result=cloudWeeklyEvidence({...evidence,rawCode:"PRIVATE",learnerName:"PRIVATE",journal:["PRIVATE"],lessonId:"PRIVATE",prompt:"PRIVATE"});
 assert.ok(result);
 assert.doesNotMatch(JSON.stringify(result),/PRIVATE|journal|rawCode|learnerName|lessonId|prompt/);
 assert.equal(result.track,"js");
 for(const bad of [{track:"private"},{family:"private"},{enough:false},{attempts:-1},{tasks:99},{predictions:0},{hints:Infinity},{firstPass:99},{recovered:99}])assert.equal(cloudWeeklyEvidence({...evidence,...bad}),null);
});
test("weekly recommendation follows evidence and is invariant under rotated options",()=>{
 const variants=[["scope",{},"scope-boxes"],["scope",{repeatedWeakness:false},"scope-check"],["syntax",{},"syntax-compare"],["output",{},"output-predict"],["output",{correctPredictions:4},"output-trace"],["syntax",{unresolved:0},"syntax-recall"],["concept",{},"concept-predict"],["transfer",{unresolved:0},"transfer-experiment"]];
 for(const [family,patch,expected] of variants){
  const ids=weeklyWorkoutIds(family);
  for(let shift=0;shift<3;shift++){
   const options=[...ids.slice(shift),...ids.slice(0,shift)].map(id=>({id}));
   const r=chooseTrustedWorkout({...evidence,family,...patch},options);
   assert.equal(r.id,expected);
   assert.equal(options[r.index].id,expected);
   assert.equal(r.source,"trusted_evidence");
   assert.equal(r.minutes,5);
  }
 }
 assert.equal(chooseTrustedWorkout({...evidence,enough:false},weeklyWorkoutIds("scope").map(id=>({id}))),null);
 assert.equal(chooseTrustedWorkout(evidence,[{id:"scope-boxes"},{id:"scope-boxes"},{id:"scope-check"}]),null);
});
