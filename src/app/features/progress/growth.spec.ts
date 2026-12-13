import { expect,it } from "vitest";
import { report,WEEK,lessonTarget } from "./growth";
import type { LearnerWeeklyEvent } from "../../shared/models/learner-progress";

const now=4*WEEK;
function event(stepId:string,at:number,passed=false):LearnerWeeklyEvent {
  return {stepId,at,track:"html",lessonId:"html:0",kind:"attempt",passed,error:passed?null:"syntax"};
}
it("counts distinct tasks, corrections and the latest outcome in time order",()=>{
  const data=report([event("x",now,true),event("x",now-5),event("x",now-3),event("y",now-2),
    {...event("z",now),error:"limit"},{...event("z",now),kind:"hint"},event("later",now+1)],now);
  expect(data.rows[0].recent).toMatchObject({first:0,tasks:2,attempts:4,recovered:1});
  expect(data.pending.map(item=>item.stepId)).toEqual(["y"]);
  expect(data.events.length).toBe(6);
  expect(data.rows[0].comparable).toBe(false);
});
it("compares disjoint weekly windows only with enough recorded tasks",()=>{
  const events=["a","b","c"].flatMap(id=>[event(id,now-WEEK),event(id,now,true)]);
  const row=report([...events,event("past",now-2*WEEK)],now).rows[0];
  expect(row.comparable).toBe(true);
  expect(row.recent.rate).toBe(100);
  expect(row.prior.rate).toBe(0);
  expect(report(Array(100).fill(events).flat(),now).rows[0].comparable).toBe(false);
});
it("resolves only known legacy and stable course identifiers",()=>{
  const lessons=[{id:"one",legacyId:"html:0",title:"One",steps:[]}];
  expect(lessonTarget(lessons,"html:0")).toBe("one");
  expect(lessonTarget(lessons,"one")).toBe("one");
  expect(lessonTarget(lessons,"../unknown")).toBeUndefined();
});
