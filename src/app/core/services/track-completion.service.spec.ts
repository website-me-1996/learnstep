import {describe,it,expect} from "vitest";
import {completedIds} from "./track-completion.service";
import {CourseDocument,CourseTrack} from "../../shared/models/curriculum";
function course(track:CourseTrack):CourseDocument{return {track,title:track,description:track,totalLessons:2,lessons:[
{id:"first",legacyId:track+":0",revision:2,title:"First",steps:[]},
{id:"second",legacyId:track+":1",revision:2,title:"Second",steps:[]}]};}
describe("curriculum-matched track completion",()=>{
 it("counts only unique current lesson completions and recognizes saved aliases",()=>{
   expect([...completedIds(course("html"),{completed:["html:0","html-1","html:0","html:99","css:1"]})!]).toEqual(["first"]);
   expect([...completedIds(course("database"),{completed:["db-2","database:1"]})!]).toEqual(["second"]);
 });
 it("reads Angular workspace completion rather than the resume index",()=>{
   expect([...completedIds(course("angular"),{version:1,progress:{lessonIndex:1,completed:["first","first","unknown"]}})!]).toEqual(["first"]);
 });
 it("counts only matching C# lesson revisions",()=>{
   expect([...completedIds(course("csharp"),{version:1,lessons:{first:{revision:2,completed:true},second:{revision:1,completed:true}}})!]).toEqual(["first"]);
 });
 it("distinguishes missing data from malformed records",()=>{
   expect(completedIds(course("html"),null)?.size).toBe(0);
   expect(completedIds(course("html"),{completed:"html:0"})).toBeNull();
   expect(completedIds(course("angular"),{version:1,progress:{completed:"first"}})).toBeNull();
 });
});
it("preserves completion when full curriculum is projected to the small index",()=>{
 for(const track of ["html","css","js","database","angular","csharp"] as const){
  const full=course(track),index={track,totalLessons:full.totalLessons,lessons:full.lessons.map(l=>({id:l.id,legacyId:l.legacyId,revision:l.revision,steps:l.steps.map(s=>({id:s.id,stdin:s.stdin}))}))};
  const raw=track==="angular"?{version:1,progress:{completed:["first"]}}:track==="csharp"?{version:1,lessons:{first:{revision:2,completed:true}}}:{completed:[track+":0"]};
  expect([...completedIds(index,raw)!]).toEqual([...completedIds(full,raw)!]);
  expect([...completedIds(index,raw)!]).toEqual(["first"]);
 }
});
