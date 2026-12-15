import {describe,it,expect} from "vitest";
import {learningInsights,DAY} from "./learner-insights";
import {LearnerWeeklyEvent} from "../../shared/models/learner-progress";
const now=Date.UTC(2026,11,15,12);
function attempt(id:string,days:number,passed=false,error="output"):LearnerWeeklyEvent{return {kind:"attempt",at:now-days*DAY,track:"js",lessonId:"js:21",stepId:id,passed,error:passed?null:error};}
describe("longitudinal learner insights",()=>{
 it("does not interpret repeated retries of one step as a general weakness",()=>{
   const r=learningInsights(Array.from({length:20},(_,i)=>attempt("one",i/2)),now);
   expect(r.tasks).toBe(1);expect(r.enough).toBe(false);expect(r.recurring).toBeNull();
 });
 it("requires repeated independent errors across days and supports recovery",()=>{
   const events=Array.from({length:12},(_,i)=>attempt(String(i),i+1,i>3));
   events.push(attempt("0",0,true),attempt("ignored",0,false,"unsupported"));
   const r=learningInsights(events,now);
   expect(r.enough).toBe(true);expect(r.recurring?.family).toBe("trace");expect(r.recurring?.steps).toBe(4);
   expect(r.recovered).toBe(1);expect(r.excluded).toBe(1);expect(r.tasks).toBe(12);
   expect(r.comparable).toBe(true);
 });
 it("excludes future and expired events and suppresses comparison when capped",()=>{
   const r=learningInsights(Array.from({length:600},(_,i)=>attempt(String(i),i%12+1)),now);
   expect(r.capped).toBe(true);expect(r.recurring).toBeNull();expect(r.comparable).toBe(false);
   const empty=learningInsights([attempt("future",-1),attempt("expired",15)],now);
   expect(empty.tasks).toBe(0);expect(empty.recent.rate).toBeNull();
 });
});