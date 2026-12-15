import assert from "node:assert/strict";
import {JSDOM} from "jsdom";
import initSqlJs from "sql.js";
import {practiceLabs} from "../practice-catalog.js";
import {runSqliteLab} from "../practice-sqlite.js";
import * as old from "../practice-check.js";
import * as current from "../src/app/features/practice/practice-check.ts";
import * as oldFeedback from "../practice-feedback.js";
import * as feedback from "../src/app/features/practice/practice-feedback.ts";
const {practiceGuidance}=feedback;
const db=await initSqlJs(),sql=request=>runSqliteLab(db,request);
const dom=new JSDOM(""),prior=globalThis.document;
let comparisons=0,web=0,sqlSteps=0,csharp=0;
const compare=async(lab,step,code,snippets,runners)=>{
 const a=await current.checkPracticeStep(lab,step,code,snippets,runners);
 const b=await old.checkPracticeStep(lab,step,code,snippets,runners);
 assert.deepEqual(a,b,lab.id+"/"+step.id+" "+String(code).slice(0,80));comparisons++;
 if(a.error){assert.deepEqual(practiceGuidance(lab,step,a)[0],a.error);assert.deepEqual(practiceGuidance(lab,step,a),oldFeedback.practiceGuidance(lab,step,b));}
 assert.equal(feedback.classifyPracticeError(step,a,code),oldFeedback.classifyPracticeError(step,b,code));
 return a;
};
try{
 for(const lab of practiceLabs.filter(l=>!l.href)){
  const snippets={};
  for(const step of lab.steps){
   assert.deepEqual(feedback.practiceGuidance(lab,step,null),oldFeedback.practiceGuidance(lab,step,null));
   assert.deepEqual(feedback.practiceJournalContext(lab,step,"ar"),oldFeedback.practiceJournalContext(lab,step,"ar"));
   const source=step.canonical??step.example;
   const reference=Array.isArray(source)?source[1]:source;
   assert.equal(current.practiceStarter(step,snippets),old.practiceStarter(step,snippets));
   if(!["html","css","js","angular","sql","csharp"].includes(step.kind))continue;
   const label=lab.id+"/"+step.id;
   assert.equal(typeof reference,"string",label);
   globalThis.document=step.kind==="html"?dom.window.document:prior;
   assert.ok((await compare(lab,step," ",snippets,{sql})).error,label);
   assert.ok((await compare(lab,step,"x".repeat(1601),snippets,{sql})).error,label);
   if(step.kind==="csharp"){csharp++;snippets[step.id]=reference;continue;}
   if(step.kind==="sql")sqlSteps++;else web++;
   for(const candidate of new Set([reference,step.kind==="sql"?"/* equivalent */\n"+reference:" \n"+reference+"\n "]))assert.ok((await compare(lab,step,candidate,snippets,{sql})).code,label);
   await compare(lab,step,step.kind==="sql"?"SELECT 999999;":reference.slice(0,Math.floor(reference.length/2)),snippets,{sql});
   snippets[step.id]=reference;
  }
 }
 // Exercise the typed .NET result/diagnostic orchestration without claiming a real compiler run.
 const lab={id:"synthetic-csharp",title:["تمرين اختبار","Test exercise"],steps:[]};
 const step={id:"edit",title:["اختبار","Test"],task:["راجع الناتج","Check output"],kind:"csharp",template:"class Test {\n{{edit}}\n}",cases:[{input:"2",output:"4"}]};
 for(const program of [{ok:true,output:"4\n"},{ok:true,output:"5"},{ok:false,diagnostics:[{id:"CS1002",severity:"Error",line:3,column:1,message:"; expected"}]},{ok:false,diagnostics:[{id:"CS0103",severity:"Error",line:2,column:1,message:"name missing"}]}]){
  await compare(lab,step,"int n=2;",{},{csharp:async()=>program});
 }
 for(const kind of ["sql","csharp"]){
  const result=await compare(lab,{...step,kind,cases:[]},"invalid",{}, {sql(){throw Error("must not run")},csharp(){throw Error("must not run")}});
  assert.ok(result.error&&!result.code);
 }
}finally{globalThis.document=prior;dom.window.close();}
assert.ok(web>0&&sqlSteps>0&&csharp>0);
console.log("PRACTICE_MIGRATION_PARITY",JSON.stringify({comparisons,web,sqlSteps,csharpReferenceStepsNotExecuted:csharp}));
