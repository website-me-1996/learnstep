import { it, expect } from "vitest";
import { openCsharp,initialSource } from "./csharp-session";

const lesson={id:"one",title:"One",revision:2,steps:[
  {id:"edit",title:"Edit",objective:"",instruction:"",starterCode:"start"}
]};
it("retains drafts across revisions and drops stale verification",()=>{
  const data=openCsharp(JSON.stringify({version:1,lessons:{
    two:{keep:42},one:{revision:1,drafts:{edit:""},verified:{edit:true},completed:true}
  }}),lesson);
  expect(initialSource(lesson,0,data.entry.drafts)).toBe("");
  expect(data.entry.completed).toBe(false);
  const saved=JSON.parse(data.serialize());
  expect(saved.lessons.two.keep).toBe(42);
  expect(saved.lessons.one.verified.edit).toBeUndefined();
});
it("refuses unsupported progress and corrupt drafts",()=>{
  expect(()=>openCsharp('{"version":2,"lessons":{}}',lesson)).toThrow();
  expect(()=>openCsharp('{"version":1,"lessons":{"one":{"drafts":[]}}}',lesson)).toThrow();
});
