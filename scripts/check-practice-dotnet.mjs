// Run the real Roslyn CompilerBridge on native .NET, with the actual Practice
// grading engine and SQLite. No learner data, mock outputs or production services.
import {spawn,spawnSync} from "node:child_process";
import {createInterface} from "node:readline";
import {fileURLToPath} from "node:url";
import path from "node:path";
import assert from "node:assert/strict";
import {practiceLabs} from "../practice-catalog.js";
import {checkPracticeStep} from "../practice-check.js";
import {practiceGuidance} from "../practice-feedback.js";
import {runSqliteLab} from "../practice-sqlite.js";
import initSqlJs from "sql.js";
const root=fileURLToPath(new URL("../",import.meta.url));
const cwd=path.join(root,"runtime/csharp");
const project=path.join(cwd,"verification/StepLearn.CSharp.Verification.csproj");
const dotnet=process.env.STEPLEARN_DOTNET||"dotnet";
const build=spawnSync(dotnet,["build",project,"-c","Release","--nologo"],{cwd,stdio:"inherit",timeout:180000});
if(build.error||build.status!==0)throw build.error??Error("Native compiler build failed");
const dll=path.join(cwd,"verification/bin/Release/net10.0/StepLearn.CSharp.Verification.dll");
const child=spawn(dotnet,[dll,root,"--practice-rpc"],{cwd,stdio:["pipe","pipe","inherit"]});
const lines=createInterface({input:child.stdout})[Symbol.asyncIterator]();
const SQL=await initSqlJs();
const sql=request=>runSqliteLab(SQL,request);
let executions=0;
async function csharp(source,input){
  executions++;
  child.stdin.write(JSON.stringify({Source:source,Input:input})+"\n");
  let timer;
  try {
    const result=await Promise.race([lines.next(),new Promise((_,reject)=>{timer=setTimeout(()=>{child.kill();reject(Error("Native compiler timeout"));},30000);})]);
    assert.ok(!result.done,"Compiler stopped unexpectedly");
    return JSON.parse(result.value);
  }finally{clearTimeout(timer);}
}
const counts={steps:0,correct:0,alternatives:0,rejected:0,combined:0}, failures=[];
try{
  for(const lab of practiceLabs.filter(l=>l.steps?.some(s=>s.kind==="csharp"))){
    const snippets={};
    for(const step of lab.steps){
      if(["choice","interact"].includes(step.kind))continue;
      const reference=step.canonical??(Array.isArray(step.example)?step.example[0]:step.example);
      if(step.kind!=="csharp"){snippets[step.id]=reference;continue;}
      const label=lab.id+"/"+step.id;
      counts.steps++;
      if(step.bridge)counts.combined++;
      try{
        for(const [kind,code] of [["correct",reference],["alternatives","/* equivalent */\n"+reference+"\n"]]){
          const result=await checkPracticeStep(lab,step,code,snippets,{sql,csharp});
          assert.ok(result.code,label+" "+kind+": "+JSON.stringify(result.error)+" "+(result.diagnostic||""));
          counts[kind]++;
        }
        const wrong=await checkPracticeStep(lab,step,") INVALID (",snippets,{sql,csharp});
        assert.ok(wrong.error&&!wrong.code,label+" malformed code was accepted");
        assert.ok(wrong.diagnostic,label+" compiler error was not retained");
        assert.deepEqual(practiceGuidance(lab,step,wrong)[0],wrong.error,label+" hint");
        counts.rejected++;
      }catch(error){failures.push({label,error:String(error)});console.error(label,String(error));}
      snippets[step.id]=reference;
    }
  }
  console.log("Native .NET Practice coverage",JSON.stringify({...counts,executions,failures}));
  assert.equal(counts.steps,149,"Practice catalog changed: audit required");
  assert.equal(failures.length,0,JSON.stringify(failures));
}finally{child.stdin.end();child.kill();}
