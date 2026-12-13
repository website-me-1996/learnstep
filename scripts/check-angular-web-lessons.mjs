// Run with Node 24 in the Angular development environment.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { compareWeb, experimentValid, webTasks } from "../src/app/features/lessons/web/web-check.ts";

for (const track of ["html","css","js"]) {
  const {lessons} = JSON.parse(readFileSync(new URL("../"+track+"-lessons.json",import.meta.url),"utf8"));
  let count = 0;
  for (const lesson of lessons) {
    const tasks = webTasks(lesson);
    for (const task of tasks) {
      assert.ok(task, lesson.id);
      const {target,before,step}=task;
      const label=lesson.id+" "+step.id;
      assert.equal(compareWeb(track,target+"\n",before,target).ok,true,label);
      for (const candidate of [before,before+"\n",before.replace(/ /,"  "),""]) {
        assert.equal(compareWeb(track,candidate,before,target).ok,false,label);
      }
      count++;
    }
    const code=tasks.at(-1).target;
    const experiment=track==="html" ? code.replace("</body>","<p>Test</p></body>") :
      code+(track==="css" ? "\nh1 { color:red; }" : "\nconsole.log(10)");
    assert.ok(experimentValid(track,experiment,code,lesson.code),lesson.id);
    const {brokenCode,fixedCode}=lesson.bugRepair;
    assert.ok(compareWeb(track,fixedCode,brokenCode,fixedCode).ok,lesson.id);
    assert.ok(!compareWeb(track,brokenCode,brokenCode,fixedCode).ok,lesson.id);
  }
  console.log(track,lessons.length,"lessons,",count,"edits");
}
