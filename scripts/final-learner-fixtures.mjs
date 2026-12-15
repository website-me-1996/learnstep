// Synthetic journals only. Compute expectations with the real analytics and
// the 14-day learning-pattern function, independently of model inference.
import assert from "node:assert/strict";
import {summarizeWeek,weeklyPlanOptions,cleanWeeklyEvents} from "../weekly-coach.js";
import {learningInsights} from "../src/app/features/dashboard/learner-insights.ts";
import {chooseTrustedWorkout} from "../hybrid-tutor-policy.js";
const now=Number(process.argv[2]||Date.now()),day=86400000;
function scenario(id,track,error,family,recurring){
 const events=[];
 const add=(at,stepId,passed,err)=>events.push({kind:"attempt",at,track,lessonId:"synthetic-"+id,stepId,concept:"Synthetic practice",passed,error:passed?null:err});
 for(let i=0;i<12;i++){
  const at=now-(12-i)*day;
  add(at,"step-"+i,i%3===0,error);
  if(i%3===1)add(at+60000,"step-"+i,true,null);
 }
 for(let i=0;i<8;i++)add(now-3*day+i*10000,"infra-"+i,false,"unsupported");
 events.push({kind:"hint",at:now-day,track,lessonId:"synthetic-"+id,stepId:"step-11",stage:1,concept:"Synthetic practice"});
 const clean=cleanWeeklyEvents(events,now);
 const scored=clean.filter(e=>e.kind!=="attempt"||e.passed||!["empty","unsupported","limit"].includes(e.error));
 const week=summarizeWeek(scored,now),insight=learningInsights(clean,now);
 assert.equal(week.focus.family,family);assert.ok(week.enough&&week.repeatedWeakness);
 assert.equal(insight.recurring.family,recurring);assert.equal(insight.tasks,12);assert.equal(insight.excluded,8);assert.ok(insight.comparable);
 const plan=weeklyPlanOptions(week);assert.equal(plan.length,3);
 const selected=chooseTrustedWorkout({...week,family},plan);assert.ok(selected);
 return {id,events,plan,expected:{family,recurring,weakness:week.weakness,tasks:week.tasks,attempts:week.attempts,recovered:week.recovered,recommendedId:selected.id}};
}
const cases=[scenario("names","csharp","name","scope","names"),scenario("trace","js","output","output","trace"),scenario("syntax","html","delimiter","syntax","syntax")];
const sparse=cases[0].events.filter(e=>e.kind==="attempt"&&e.stepId==="step-11").slice(0,1);
const sparseWeek=summarizeWeek(sparse,now);assert.equal(sparseWeek.enough,false);assert.equal(learningInsights(sparse,now).recurring,null);
process.stdout.write(JSON.stringify({cases,sparse}));
