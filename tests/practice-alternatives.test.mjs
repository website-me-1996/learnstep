import test from "node:test";
import assert from "node:assert/strict";
import {JSDOM} from "jsdom";
import initSqlJs from "sql.js";
import {practiceLabs} from "../practice-catalog.js";
import {checkPracticeStep} from "../practice-check.js";
import {practiceGuidance} from "../practice-feedback.js";
import {runSqliteLab} from "../practice-sqlite.js";
const SQL=await initSqlJs(),sql=request=>runSqliteLab(SQL,request);
test("authored web/Angular/SQL practice steps accept reference and bounded equivalent variants",async()=>{
  const dom=new JSDOM("");
  const original=globalThis.document;
  const counts={html:0,css:0,js:0,angular:0,sql:0,csharpSkipped:0,interactionSkipped:0};
  try{
    for(const lab of practiceLabs){
      const snippets={};
      for(const step of lab.steps??[]){
        if(step.kind==="csharp"){counts.csharpSkipped++;continue;}
        if(["choice","interact"].includes(step.kind)){counts.interactionSkipped++;continue;}
        if(!["html","css","js","angular","sql"].includes(step.kind))continue;
        const label=lab.id+"/"+step.id;
        const source=step.canonical??step.example;
        const refs=Array.isArray(source)?source:[source];
        globalThis.document=step.kind==="html"?dom.window.document:original;
        for(const ref of refs){
          assert.equal(typeof ref,"string",label);
          const alternative=step.kind==="sql"?"/* equivalent */\n"+ref.replace(/^[a-z]+/i,s=>s.toLowerCase()):" \n"+ref+"\n ";
          for(const candidate of new Set([ref,alternative])){
            const result=await checkPracticeStep(lab,step,candidate,snippets,{sql});
            assert.ok(result.code,label+" "+JSON.stringify(result.error));
            counts[step.kind]++;
          }
        }
        const invalid=await checkPracticeStep(lab,step," ",snippets,{sql});
        assert.ok(invalid.error,label);
        assert.deepEqual(practiceGuidance(lab,step,invalid)[0],invalid.error,label+" hint");
        snippets[step.id]=refs[0];
      }
    }
  }finally{globalThis.document=original;dom.window.close();}
  for(const kind of ["html","css","js","angular","sql"])assert.ok(counts[kind]>0,kind);
  console.log("Practice alternative coverage:",JSON.stringify(counts));
});

test("choice and interaction hints preserve the current failed action at both levels",()=>{
 for(const kind of ["choice","interact"]){
  const lab=practiceLabs.find(l=>l.steps?.some(s=>s.kind===kind));
  const step=lab.steps.find(s=>s.kind===kind);
  const error=["هذا الاختيار لم يحقق المطلوب","This action did not meet the task"];
  const hints=practiceGuidance(lab,step,{error});
  assert.deepEqual(hints[0],error);
  assert.match(hints[1][1],/This action did not meet the task/);
 }
});

test("SQL overflow cannot satisfy a finite answer in either checker",async()=>{
  const angular=await import("../src/app/features/practice/practice-check.ts");
  const lab={fixture:{tables:[]}};
  for(const check of [checkPracticeStep,angular.checkPracticeStep]){
    for(const ordered of [true,false]){
      const step={kind:"sql",ordered,rows:[[0.3]]};
      const valid=await check(lab,step,"SELECT 0.1 + 0.2 AS price",{},{sql});
      assert.ok(valid.code);
      for(const input of ["SELECT 1e999 AS price","SELECT -1e999 AS price"]){
        const result=await check(lab,step,input,{},{sql});
        assert.ok(result.error);
        assert.match(result.error[1],ordered?/row 1, column price/:/row 1 in your result/);
      }
    }
  }
});
