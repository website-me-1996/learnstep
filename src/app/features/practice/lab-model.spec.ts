import { expect, it } from "vitest";
import { practiceLabs } from "../../../../practice-catalog.js";
import { checkPracticeStep } from "../../../../practice-check.js";
import { practiceGuidance } from "../../../../practice-feedback.js";
import { readLab, snippets, checkPreview } from "./lab-model";

it("supports every individual lab and both hint stages in both languages",async()=>{
  const labs=practiceLabs.filter(lab=>!lab.href);
  expect(labs).toHaveLength(349);
  let total=0;
  for(const lab of labs){
    const answers=[];
    for(const step of lab.steps){
      total++;
      const hints=practiceGuidance(lab,step,null);
      expect(hints,lab.id).toHaveLength(2);
      for(const pair of hints){
        expect(pair,lab.id).toHaveLength(2);
        expect(pair.every(value=>typeof value==="string" && value.length>0),lab.id).toBe(true);
      }
      if(step.kind==="choice") expect(step.options?.[step.correct!],lab.id).toBeTruthy();
      let code=null;
      if(["css","html","js","angular"].includes(step.kind)){
        const value=step.example??step.canonical;
        const sample=Array.isArray(value)?value[1]:value!;
        const result=await checkPracticeStep(lab,step,sample,{},null,new AbortController().signal);
        expect(result.code,lab.id+" "+step.id).toBeTruthy();
        code=result.code;
      }
      if(["sql","csharp"].includes(step.kind)) code=step.example;
      answers.push({id:step.id,code});
    }
    const restored=readLab(lab,JSON.stringify({answers}));
    expect(restored.cursor,lab.id).toBe(lab.steps.length);
  }
  expect(total).toBe(1057);
});

it("rejects mismatched saved steps and limits snippets to accepted prior code",()=>{
  const lab=practiceLabs.find(l=>l.id==="student-filter")!;
  expect(()=>readLab(lab,'{"answers":[{"id":"different"}]}')).toThrow();
  const state=readLab(lab,JSON.stringify({cursor:2,answers:lab.steps.slice(0,3).map(s=>({id:s.id,code:s.example}))}));
  expect(Object.keys(snippets(state))).toEqual([lab.steps[1].id]);
});

it("requires the expected preview text and no runtime error before accepting JS",()=>{
  const result={code:"sample"};
  expect(checkPreview(result,"5","4").code).toBeUndefined();
  expect(checkPreview(result,"5","5","failed").code).toBeUndefined();
  expect(checkPreview(result,"5","5")).toBe(result);
});
