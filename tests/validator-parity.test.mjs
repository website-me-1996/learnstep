import test from "node:test";
import assert from "node:assert/strict";
import {JSDOM} from "jsdom";
import {checkPracticeStep,checkWebSnippet} from "../practice-check.js";
import {checkBuildAnswer} from "../guided-web-engine.js";
import {buildSteps} from "../guided-web-steps.js";
import {checkChallenge} from "../csharp-runtime.js";
import {answerIssue} from "../angular-answer.js";
import {evaluateDatabaseAnswer} from "../database-lesson-answer.js";
import {practiceLabs} from "../practice-catalog.js";
import initSqlJs from "sql.js";
import {runSqliteLab} from "../practice-sqlite.js";
const task=["نفّذ المطلوب","Complete the task"];
const sqlite=await initSqlJs();
const sql=request=>runSqliteLab(sqlite,request);
test("HTML: harmless class and reordered attributes accepted; an ID with extra whitespace is not the same ID",()=>{
  const old=globalThis.document;
  globalThis.document=new JSDOM("").window.document;
  try{
    const step={kind:"html",canonical:'<h1 id="question">Hello</h1>',task};
    assert.ok(checkWebSnippet(step,"<h1 class='question' id='question'>Hello</h1>").code);
    for(const value of ['id=" question"','id="question "','class="question"','id="question" onclick="bad()"'])
      assert.ok(checkWebSnippet(step,"<h1 "+value+">Hello</h1>").error,value);
    const button=buildSteps.find(s=>s.id==="button");
    assert.ok(checkBuildAnswer(button,'<button id="details-button" class="extra">Details</button>',[]).code);
    assert.ok(checkBuildAnswer(button,'<button id="details-button ">Details</button>',[]).error);
  }finally{globalThis.document=old;}
});
test("CSS: rem is converted for BOTH the original and changed padding",()=>{
  const step=buildSteps.find(s=>s.id==="adjust");
  const answers=[];
  answers[buildSteps.findIndex(s=>s.id==="padding")]="padding: 1.5rem;";
  assert.ok(checkBuildAnswer(step,"padding: 16px;",answers).code);
  assert.ok(checkBuildAnswer(step,"padding: 1rem;",answers).code);
  assert.ok(checkBuildAnswer(step,"padding: 24px;",answers).error);
  assert.ok(checkBuildAnswer(step,"padding: 4px;",answers).error);
  const practice=practiceLabs.find(l=>l.id==="css-padding").steps.find(s=>s.id==="apply");
  assert.ok(checkWebSnippet(practice,"padding: 1rem;").code);
  assert.ok(checkWebSnippet(practice,"padding: 1px;").error);
});
test("JavaScript: boolean conversion is not a truthy value; comparison equivalence remains accepted",()=>{
  const step={kind:"js",canonical:"output.textContent = flag ? true : false;",task};
  assert.ok(checkWebSnippet(step,"output.textContent = flag;").error);
  assert.ok(checkWebSnippet(step,"output.textContent = flag ? true : false;").code);
  const comparison={kind:"js",canonical:"output.textContent = count > 2 ? true : false;",task};
  assert.ok(checkWebSnippet(comparison,"output.textContent = count > 2;").code);
  assert.ok(checkWebSnippet(comparison,"output.textContent = count >= 2;").error);
});
test("Angular: a fake assignment in a comment or a string is not a signal field",()=>{
  const lesson={id:"ng-signal-01",file:"src/app/app.ts",code:"selectedSeat = signal();",expected:"signal()"};
  assert.equal(answerIssue("selectedSeat = signal();",lesson),null);
  assert.ok(answerIssue("signal(); // selectedSeat = signal();",lesson));
  assert.ok(answerIssue('const fake = "selectedSeat = signal()"; signal();',lesson));
});
test("C#: a dead assignment cannot prove a variable was updated",()=>{
  const challenge={output:"5\n",updated:["count"]};
  assert.equal(checkChallenge("int count=5; if (false) { count=7; } Console.WriteLine(count);",challenge).passed,false);
  assert.equal(checkChallenge("int count=2; count += 3; Console.WriteLine(count);",challenge).passed,true);
  assert.equal(checkChallenge("int count=2; count = count + 3; Console.WriteLine(count);",challenge).passed,true);
});
test("SQL: equivalent boundary queries pass; wrong boundary fails on SQLite",async()=>{
  const lab=practiceLabs.find(l=>l.id==="student-filter");
  const step=lab.steps.find(s=>s.kind==="sql");
  // Use the actual curriculum contract; each SQL step receives its earlier reference snippets.
  const snippets={};
  for(const s of lab.steps){
    if(s.kind==="sql"){
      const reference=s.example;
      assert.ok((await checkPracticeStep(lab,s,reference,snippets,{sql})).code,s.id);
      const equivalent=reference.replace(/\bSELECT\b/i,"select").replace(/\bFROM\b/i,"from");
      assert.ok((await checkPracticeStep(lab,s,equivalent,snippets,{sql})).code,s.id);
      assert.ok((await checkPracticeStep(lab,s,"SELECT 999;",snippets,{sql})).error,s.id);
      snippets[s.id]=reference;
    }
  }
  assert.ok(step);
});
test("SQL/C# never award credit if the test case list is empty",async()=>{
  for(const kind of ["sql","csharp"]){
    const result=await checkPracticeStep({steps:[]},{kind,cases:[],task,template:"{{edit}}"},"invalid",{},{
      sql(){throw Error("unexpected execution");},csharp(){throw Error("unexpected execution");}
    });
    assert.ok(result.error);
    assert.equal(result.code,undefined);
  }
});
test("Database prediction keeps partial rows incomplete and rejects a wrong ordering",()=>{
  const scene={kind:"predict",expected:{columns:["Name","Score"],rows:[["Mona",85],["Ali",90]]},ordered:true};
  assert.equal(evaluateDatabaseAnswer(scene,"Mona | 85").status,"partial");
  assert.equal(evaluateDatabaseAnswer(scene,"Ali | 90\nMona | 85").status,"order");
  assert.equal(evaluateDatabaseAnswer(scene,"Mona | 85\nAli | 90").status,"correct");
});

test("C#: an intentionally skipped branch can prove the update with another test input",()=>{
  const challenge={output:"5\n",updated:["count"],cases:[{inputs:{enabled:true},output:"7\n"}]};
  assert.equal(checkChallenge("bool enabled=false; int count=5; if (enabled) { count=7; } Console.WriteLine(count);",challenge).passed,true);
});

test("script and SQL hints identify the checked wrong token",async()=>{
 const step={kind:"js",canonical:"output.textContent = first + second;",task};
 const result=checkWebSnippet(step,"output.textContent = first - second;");
 assert.ok(result.error);
 assert.match(result.error[1],/operator -/);
 const lab=practiceLabs.find(l=>l.id==="sql-sold-out");
 const wrong=await checkPracticeStep(lab,lab.steps[1],"SELECT Title AS WrongCol FROM Books WHERE Copies = 0;",{}, {sql});
 assert.match(wrong.error[1],/WrongCol/);
});

test("matching output counts still identify a wrong SQL row and C# output line",async()=>{
 const lab=practiceLabs.find(l=>l.id==="student-filter");const s=lab.steps.find(x=>x.id==="order");
 const wrong=await checkPracticeStep(lab,s,"SELECT Name, Score FROM Students WHERE Score >= 80 ORDER BY Score ASC;",{}, {sql});
 assert.match(wrong.error[1],/row 1, column Name/);
 const check=checkChallenge('Console.WriteLine(1); Console.WriteLine(3);',{output:"1\n2\n"});
 assert.equal(check.passed,false);assert.match(check.message,/رقم 2/);
});
