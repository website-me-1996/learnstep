import {answerIssue as legacyAnswerIssue} from "../angular-answer.js";
import {answerIssue} from "../src/app/features/lessons/special/angular-answer.ts";
import assert from "node:assert/strict";
import course from "../angular-lessons.json" with {type:"json"};
import { matchesExpectedSnippet, isAllowedProjectPath } from "../src/app/features/lessons/special/angular-snippets.ts";

let checked = 0, alternatives=0;
for (const lesson of course.lessons) {
  assert.deepEqual(lesson.steps.map(s=>s.id),["idea","anatomy","practice","experiment","quiz"]);
  const quiz = lesson.steps.at(-1);
  assert.ok(quiz.options[quiz.correct]);
  if (lesson.command) {
    assert.equal(lesson.command,"npm run build");
    continue;
  }
  assert.ok(isAllowedProjectPath(lesson.file));
  assert.ok(matchesExpectedSnippet(lesson.code,lesson.expected),lesson.id);
  assert.ok(!matchesExpectedSnippet("",lesson.expected),lesson.id);
  assert.equal(answerIssue(lesson.code,lesson),null,lesson.id);
  assert.ok(answerIssue("",lesson),lesson.id);
  for(const candidate of [lesson.code,"",lesson.expected,"// "+lesson.expected,lesson.code.slice(0,Math.floor(lesson.code.length/2)),lesson.code+"\n{",lesson.code+"\n/* comment */",lesson.code.replace(/\b(price|title|name)\b/g,"wrongField")]){
    assert.deepEqual(answerIssue(candidate,lesson),legacyAnswerIssue(candidate,lesson),lesson.id+" migration parity");
  }
  for(const variant of ["\n"+lesson.code+"\n",lesson.code+"\n  \n"]){
    assert.ok(matchesExpectedSnippet(variant,lesson.expected),lesson.id+" alternative snippet");
    assert.equal(answerIssue(variant,lesson),null,lesson.id+" alternative structure");
    assert.deepEqual(answerIssue(variant,lesson),legacyAnswerIssue(variant,lesson),lesson.id+" formatting parity");
    alternatives++;
  }
  checked++;
}
assert.equal(checked,105);
console.log("ANGULAR_MIGRATION_PARITY",checked*10,"comparisons");
console.log(alternatives,"equivalent formatting variants;",checked,"file lessons and",course.lessons.length-checked,"build command lessons (runtime tested separately)");
