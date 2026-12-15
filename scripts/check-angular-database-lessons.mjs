import assert from "node:assert/strict";
import initSqlJs from "sql.js";
import course from "../database-lessons.json" with {type:"json"};
import {runSqliteLab} from "../practice-sqlite.js";
import {prepareDatabaseLesson,evaluateDatabaseSql} from "../database-lesson-plan.js";
import * as old from "../database-lesson-answer.js";
import * as current from "../src/app/features/lessons/database/database-lesson-answer.ts";
const sqlite=await initSqlJs(),execute=async request=>runSqliteLab(sqlite,request);
let comparisons=0,scenes=0,sqlScenes=0;
const same=(a,b,label)=>{assert.deepEqual(a,b,label);comparisons++;};
const empty={cells:[],shaped:false};
for(const lesson of course.lessons){
 const plan=await prepareDatabaseLesson(lesson,execute);
 assert.ok(plan?.scenes.length,lesson.id);
 const prefix=lesson.id;
 for(const saved of [null,{}, {revision:plan.revision,cursor:999,answers:Object.fromEntries(plan.scenes.map(s=>[s.id,{state:"solution",draft:"example",cells:["0:0","0:0","999:999"],shaped:true,scaffold:true}]))},{revision:plan.revision,answers:Object.fromEntries(plan.scenes.map(s=>[s.id,{state:"correct"}]))}]){
  const a=current.databaseVisualRecord(plan,saved),b=old.databaseVisualRecord(plan,saved);
  same(a,b,prefix+" restored session");
  same(current.databaseLessonVerification(plan,a),old.databaseLessonVerification(plan,b),prefix+" verification");
 }
 for(const scene of plan.scenes){
  scenes++;const label=prefix+"/"+scene.id;
  const attempts=["", "لا أعرف","not sure","wrong value","؟؟؟", "999999"];
  if(scene.kind==="choice"){
   for(let i=0;i<scene.options.length;i++){
    attempts.push(i,...scene.options[i],...(scene.aliases?.[i]??[]));
    assert.equal(current.evaluateDatabaseAnswer(scene,i).status==="correct",i===scene.correct,label);
   }
  }else if(scene.kind==="cell"){
   for(const value of [scene.expected,...(scene.alternatives??[])]){
    const str=value===null?"NULL":String(value);
    attempts.push(str," "+str+" ");
    assert.equal(current.evaluateDatabaseAnswer(scene,str).status,"correct",label);
   }
  }else if(scene.kind==="predict"){
   const rows=scene.expected.rows;
   const stringify=(rows,sep)=>rows.map(row=>row.map(v=>v===null?"NULL":String(v)).join(sep)).join("\n");
   const correct=rows.length?stringify(rows," | "):"no rows";
   attempts.push(correct,stringify([...rows].reverse()," → "),stringify(rows.slice(0,-1)," | "),correct+"\nextra | extra",scene.expected.columns.join(" | "));
   assert.equal(current.evaluateDatabaseAnswer(scene,correct).status,"correct",label);
   for(const start of [empty,{cells:[],shaped:true}]){
    let progress=start;
    for(let i=0;i<scene.expected.rows.length*scene.expected.columns.length+1;i++){
     same(current.databaseResultDraft(scene,progress),old.databaseResultDraft(scene,progress),label+" draft");
     const cell=current.predictionCell(scene,progress);
     same(cell,old.predictionCell(scene,progress),label+" next cell");
     if(!cell)break;
     const result=current.evaluateDatabaseAnswer(scene,cell.value===null?"NULL":String(cell.value),progress);
     same(result,old.evaluateDatabaseAnswer(scene,cell.value===null?"NULL":String(cell.value),progress),label+" partial");
     if(result.status==="correct"||!result.cells)break;
     progress={cells:result.cells,shaped:!!result.shaped};
    }
   }
  }else if(scene.kind==="sql"){
   sqlScenes++;
   // Execution remains in the existing SQLite runner; test that its contract still holds.
   assert.ok((await evaluateDatabaseSql(plan,scene,scene.solution,execute)).code,label);
   same(current.databaseResultDraft(scene,empty),old.databaseResultDraft(scene,empty),label+" SQL preview");
   continue;
  }
  for(const attempt of attempts)same(current.evaluateDatabaseAnswer(scene,attempt,empty),old.evaluateDatabaseAnswer(scene,attempt,empty),label+" answer "+String(attempt));
 }
}
assert.equal(course.lessons.length,124);
console.log("DATABASE_MIGRATION_PARITY",JSON.stringify({lessons:course.lessons.length,scenes,sqlScenes,comparisons}));
