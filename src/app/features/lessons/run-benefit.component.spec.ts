import {describe,it,expect} from "vitest";
import {runBenefit} from "./run-benefit.component";
describe("Run teaching benefit",()=>{
 it("uses the shared concept bank with a distinct extra explanation",()=>{
   const context={track:"js",concept:"for loop",conceptEn:"Loop",task:"for loop",lessonFact:"",submission:"for(let i=0;i<3;i++) console.log(i)"};
   const first=runBenefit(context), more=runBenefit(context,true);
   expect(first.code).toContain("for");
   expect(first.arabic).not.toEqual(more.arabic);
   expect(more.english).not.toEqual(first.english);
 });
 it("does not expose the contextual fallback model instructions in English",()=>{
   const context={track:"html",concept:"zzzz unlisted topic",conceptEn:"Unlisted topic",task:"zzzz",lessonFact:"Example fact",submission:"<p>demo</p>"};
   const result=runBenefit(context);
   expect(result.english).not.toContain("Authored curriculum fact:");
   expect(result.english).not.toContain("Do not infer");
   expect(result.code).toBe("");
 });
 it("keeps the extra explanation distinct for a model-selected angle",()=>{
   const context={track:"database",concept:"JOIN",conceptEn:"JOIN",task:"JOIN",lessonFact:"",submission:"SELECT * FROM Students JOIN Departments ON Students.DepartmentID=Departments.ID"};
   expect(runBenefit(context,false,1).arabic).not.toEqual(runBenefit(context,true,1).arabic);
   expect(runBenefit(context,false,9)).toEqual(runBenefit(context));
 });
});
