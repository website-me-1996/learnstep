import assert from "node:assert/strict";
import { runProgram } from "../src/app/features/lessons/special/csharp-engine/csharp-runtime.ts";
import { checkChallenge } from "../src/app/features/lessons/special/csharp-challenge.ts";
import course from "../csharp-lessons.json" with { type: "json" };

let checks = 0;
let changedInputs = 0;
let alternatives = 0;
for (const lesson of course.lessons) {
  const baseline = lesson.steps.find(step => step.id === "edit").challenge.output;
  for (const step of lesson.steps) {
    if (step.id === "trace") runProgram(step.code, {}, step.stdin ?? "");
    if (!step.challenge) continue;
    const stdin = step.challenge.stdin ?? step.stdin ?? "";
    const check = input => checkChallenge(step.solution, step.challenge, baseline, input);
    assert.equal(checkChallenge("", step.challenge, baseline, stdin).passed, false, lesson.id);
    assert.ok(check(stdin).passed, `${lesson.id}/${step.id}`);
    const candidates = new Set([`// equivalent answer\n${step.solution}\n`, `${step.solution}\n\n`]);
    const compound = step.solution.replace(/^(\s*)([A-Za-z_]\w*) = \2 \+ 1;$/gm, "$1$2 += 1;");
    if (compound !== step.solution) candidates.add(compound);
    for (const candidate of candidates) {
      assert.ok(checkChallenge(candidate, step.challenge, baseline, stdin).passed, `${lesson.id}/${step.id} alternative`);
      alternatives++;
    }
    if (stdin !== (step.stdin ?? "") && !check(step.stdin ?? "").passed) changedInputs++;
    checks++;
  }
}
assert.equal(checks, 585);
assert.equal(changedInputs, 16);
console.log(course.lessons.length, "C# lessons,", checks, "solutions,", changedInputs, "input changes");
console.log(alternatives, "C# generated equivalent variants");
