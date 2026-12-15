import {describe,it,expect} from "vitest";
import {skillReview} from "./skill-review";
import type {LearnerWeeklyEvent} from "../../shared/models/learner-progress";
const DAY=86400000,now=Date.UTC(2026,11,15,12);
function attempt(stepId:string,at:number,passed=true,error:string|null=null):LearnerWeeklyEvent{return {kind:"attempt",track:"js",lessonId:"js:22",stepId,at,passed,error};}
describe("evidence-backed skill review",()=>{
 it("does not count repeated same-day attempts as independent practice days",()=>{
  const [row]=skillReview([attempt("a",now-1000),attempt("a",now),attempt("b",now)],now);
  expect(row.steps).toBe(2);expect(row.independentDays).toBe(1);expect(row.dueAt).toBe(now+DAY);expect(row.status).toBe("observing");
 });
 it("uses 3 and 7 day intervals only for recorded successful practice days",()=>{
  const events=[attempt("a",now-2*DAY),attempt("b",now-DAY)];
  expect(skillReview(events,now)[0].dueAt).toBe(now+2*DAY);
  events.push(attempt("c",now));
  const [row]=skillReview(events,now);expect(row.dueAt).toBe(now+7*DAY);expect(row.status).toBe("practiced");
 });
 it("makes unresolved steps due and excludes technical and empty failures",()=>{
  const [row]=skillReview([attempt("a",now-1000),attempt("a",now,false,"output"),attempt("b",now,false,"unsupported")],now);
  expect(row.steps).toBe(1);expect(row.unresolved).toBe(1);expect(row.dueAt).toBe(now);
 });
 it("does not count a first success preceded by a hint or expose expired events",()=>{
  const a=attempt("a",now);
  const [row]=skillReview([{...a,kind:"hint",at:now-1000},a,attempt("old",now-15*DAY)],now);
  expect(row.independentDays).toBe(0);expect(row.steps).toBe(1);
 });
});