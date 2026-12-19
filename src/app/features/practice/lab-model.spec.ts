import { expect, it } from "vitest";
import { practiceLabs } from "../../../../practice-catalog.js";
import { checkPracticeStep } from "./practice-check";
import { practiceGuidance } from "./practice-feedback";
import { buildCsharpHintOptions } from "./csharp-hints";
import { readLab, snippets, checkPreview } from "./lab-model";

it("supports every individual lab and both hint stages in both languages",async()=>{
  const labs=practiceLabs.filter(lab=>!lab.href);
  expect(labs).toHaveLength(349);
  const arabicRe=/[\u0600-\u06FF]/;
  const bannedHints=/وابص|في اللقطة دي|اقرأ المطلوب من التطبيق، واختار الفعل اللي يجهّزك للخطوة الجاية\./;
  let total=0;
  for(const lab of labs){
    const answers=[];
    const planStep=lab.steps[0];
    if(planStep?.kind==="choice" && lab.sketch?.length){
      const correct=planStep.options?.[planStep.correct!];
      for(const part of lab.sketch){
        expect(part[0],lab.id+" sketch AR spoiler").not.toBe(correct?.[0]);
        expect(part[1],lab.id+" sketch EN spoiler").not.toBe(correct?.[1]);
      }
    }
    for(const step of lab.steps){
      total++;
      const hints=practiceGuidance(lab,step,null);
      expect(hints,lab.id).toHaveLength(2);
      for(const pair of hints){
        expect(pair,lab.id).toHaveLength(2);
        expect(pair.every(value=>typeof value==="string" && value.length>0),lab.id).toBe(true);
        expect(bannedHints.test(pair[0]),lab.id+" "+step.id+" banned hint: "+pair[0]).toBe(false);
        expect(arabicRe.test(pair[1]),lab.id+" "+step.id+" Arabic in EN hint: "+pair[1]).toBe(false);
      }
      expect(hints[0][0],lab.id+" "+step.id+" distinct AR hints").not.toBe(hints[1][0]);
      expect(hints[0][1],lab.id+" "+step.id+" distinct EN hints").not.toBe(hints[1][1]);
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

it("enforces high-value regression checks on rewritten exercise hints",()=>{
  const bookSearch=practiceLabs.find(l=>l.id==="book-search")!;
  const prefixHints=practiceGuidance(bookSearch,bookSearch.steps[0],null);
  expect(prefixHints[0][0]).toMatch(/LIKE/);
  expect(prefixHints[0][0]).toMatch(/%/);
  expect(prefixHints[0][0]).toMatch(/Title/);

  const ngToSignal=practiceLabs.find(l=>l.id==="ng-to-signal")!;
  const signalHints=practiceGuidance(ngToSignal,ngToSignal.steps[1],null);
  expect(signalHints[0][0]).toMatch(/toSignal/);
  expect(signalHints[1][0]).toMatch(/initialValue/);
  expect(signalHints[0][0]).not.toMatch(/inject/);
  expect(signalHints[1][0]).not.toMatch(/inject/);

  const bridgeDir=practiceLabs.find(l=>l.id==="bridge-library-directory")!;
  const plan=bridgeDir.steps[0];
  expect(plan.hint?.[0]).not.toBe(plan.options?.[plan.correct!][0]);
  expect(plan.hint?.[1]).not.toBe(plan.options?.[plan.correct!][1]);

  const ticket=practiceLabs.find(l=>l.id==="ticket-receipt")!;
  const totalStep=ticket.steps[1];
  const totalHint=buildCsharpHintOptions({lab:ticket,step:totalStep,userCode:"",snippets:{},attempt:null,stage:2}).fallback;
  expect(totalHint[0]).not.toMatch(/المتغيّرات الجاهزة[^.]*total/);
  expect(totalHint[0]).toMatch(/المتغيّر المطلوب تعريفه[^.]*total/);
  expect(totalHint[1]).not.toMatch(/Available variables[^.]*total/i);
  expect(totalHint[1]).toMatch(/total/i);

  const swap=practiceLabs.find(l=>l.id==="cs-swap-array-ends")!;
  const swapHint=buildCsharpHintOptions({lab:swap,step:swap.steps[1],userCode:"",snippets:{},attempt:null,stage:2}).fallback;
  expect(swapHint[0]).not.toMatch(/المتغيّر المطلوب تعريفه[^.]*values/);
  expect(swapHint[0]).toMatch(/المتغيّرات الجاهزة[^.]*values/);
  expect(swapHint[1]).not.toMatch(/define before the code after yours[^.]*values/i);

  const append=practiceLabs.find(l=>l.id==="cs-append-list-item")!;
  const appendHint=buildCsharpHintOptions({lab:append,step:append.steps[1],userCode:"",snippets:{},attempt:null,stage:2}).fallback;
  expect(appendHint[0]).not.toMatch(/المتغيّر المطلوب تعريفه[^.]*values/);
  expect(appendHint[0]).toMatch(/المتغيّرات الجاهزة[^.]*values/);
  expect(appendHint[1]).not.toMatch(/define before the code after yours[^.]*values/i);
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
