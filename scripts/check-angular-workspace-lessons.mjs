import { answerIssue } from "../src/app/features/lessons/special/angular-answer.ts";
import assert from "node:assert/strict";
import course from "../angular-lessons.json" with { type: "json" };
import { matchesExpectedSnippet, isAllowedProjectPath } from "../src/app/features/lessons/special/angular-snippets.ts";

let checked = 0;
let alternatives = 0;
for (const lesson of course.lessons) {
  assert.deepEqual(lesson.steps.map(s => s.id), ["idea", "anatomy", "practice", "experiment", "quiz"]);
  const quiz = lesson.steps.at(-1);
  assert.ok(quiz.options[quiz.correct]);
  if (lesson.command) {
    assert.equal(lesson.command, "npm run build");
    continue;
  }
  assert.ok(isAllowedProjectPath(lesson.file));
  assert.ok(matchesExpectedSnippet(lesson.code, lesson.expected), lesson.id);
  assert.ok(!matchesExpectedSnippet("", lesson.expected), lesson.id);
  assert.equal(answerIssue(lesson.code, lesson), null, lesson.id);
  assert.ok(answerIssue("", lesson), lesson.id);
  for (const variant of [`\n${lesson.code}\n`, `${lesson.code}\n  \n`]) {
    assert.ok(matchesExpectedSnippet(variant, lesson.expected), `${lesson.id} alternative snippet`);
    assert.equal(answerIssue(variant, lesson), null, `${lesson.id} alternative structure`);
    alternatives++;
  }
  checked++;
}
assert.equal(checked, 105);
console.log("ANGULAR_WORKSPACE_CHECK", checked * 10, "checks");
console.log(alternatives, "equivalent formatting variants;", checked, "file lessons and", course.lessons.length - checked, "build command lessons (runtime tested separately)");
