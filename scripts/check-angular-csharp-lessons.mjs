import assert from "node:assert/strict";
import { checkChallenge, runProgram } from "../csharp-runtime.js";
import course from "../csharp-lessons.json" with { type: "json" };

let checks = 0;
let changedInputs = 0;
for (const lesson of course.lessons) {
  const baseline = lesson.steps.find(step => step.id === "edit").challenge.output;
  for (const step of lesson.steps) {
    if (step.id === "trace") runProgram(step.code, {}, step.stdin ?? "");
    if (!step.challenge) continue;
    const stdin = step.challenge.stdin ?? step.stdin ?? "";
    const check = input => checkChallenge(step.solution, step.challenge, baseline, input);
    assert.equal(checkChallenge("",step.challenge,baseline,stdin).passed,false,lesson.id);
    assert.ok(check(stdin).passed, lesson.id + "/" + step.id);
    if (stdin !== (step.stdin ?? "") && !check(step.stdin ?? "").passed) changedInputs++;
    checks++;
  }
}
assert.equal(checks, 585);
assert.equal(changedInputs, 16);
console.log(course.lessons.length, "C# lessons,", checks, "solutions,", changedInputs, "input changes");
