import assert from "node:assert/strict";
import initSqlJs from "sql.js";
import course from "../database-lessons.json" with { type: "json" };
import { runSqliteLab } from "../src/app/features/practice/engine/practice-sqlite.ts";
import { prepareDatabaseLesson, evaluateDatabaseSql } from "../src/app/features/lessons/database/engine/database-lesson-plan.ts";
import * as current from "../src/app/features/lessons/database/database-lesson-answer.ts";

const sqlite = await initSqlJs();
const execute = async request => runSqliteLab(sqlite, request);
let checks = 0;
let scenes = 0;
let sqlScenes = 0;
const empty = { cells: [], shaped: false };

for (const lesson of course.lessons) {
  const plan = await prepareDatabaseLesson(lesson, execute);
  assert.ok(plan?.scenes.length, lesson.id);
  const prefix = lesson.id;
  for (const saved of [
    null,
    {},
    {
      revision: plan.revision,
      cursor: 999,
      answers: Object.fromEntries(
        plan.scenes.map(s => [s.id, { state: "solution", draft: "example", cells: ["0:0", "0:0", "999:999"], shaped: true, scaffold: true }])
      )
    },
    { revision: plan.revision, answers: Object.fromEntries(plan.scenes.map(s => [s.id, { state: "correct" }])) }
  ]) {
    const a = current.databaseVisualRecord(plan, saved);
    current.databaseLessonVerification(plan, a);
    checks += 2;
  }
  for (const scene of plan.scenes) {
    scenes++;
    const label = `${prefix}/${scene.id}`;
    const attempts = ["", "لا أعرف", "not sure", "wrong value", "؟؟؟", "999999"];
    if (Array.isArray(scene.quizzes) && scene.quizzes.length > 0) {
      for (const [qIdx, q] of scene.quizzes.entries()) {
        assert.ok(q.id && q.question && q.explanation, `${label}/q${qIdx} missing fields`);
        assert.ok(Array.isArray(q.options) && q.options.length >= 2, `${label}/q${qIdx} invalid options`);
        assert.ok(Number.isInteger(q.correct) && q.correct >= 0 && q.correct < q.options.length, `${label}/q${qIdx} invalid correct index`);
        for (let optIdx = 0; optIdx < q.options.length; optIdx++) {
          const res = current.evaluateDatabaseQuiz(scene, qIdx, optIdx);
          assert.equal(res.correct, optIdx === q.correct, `${label}/q${qIdx}/opt${optIdx}`);
          assert.equal(res.explanation, q.explanation, `${label}/q${qIdx} explanation mismatch`);
          checks++;
        }
      }
    }
    if (scene.kind === "choice") {
      for (let i = 0; i < scene.options.length; i++) {
        attempts.push(i, ...scene.options[i], ...(scene.aliases?.[i] ?? []));
        assert.equal(current.evaluateDatabaseAnswer(scene, i).status === "correct", i === scene.correct, label);
      }
    } else if (scene.kind === "cell") {
      for (const value of [scene.expected, ...(scene.alternatives ?? [])]) {
        const str = value === null ? "NULL" : String(value);
        attempts.push(str, ` ${str} `);
        assert.equal(current.evaluateDatabaseAnswer(scene, str).status, "correct", label);
      }
    } else if (scene.kind === "predict") {
      const rows = scene.expected.rows;
      const stringify = (list, sep) => list.map(row => row.map(v => (v === null ? "NULL" : String(v))).join(sep)).join("\n");
      const correct = rows.length ? stringify(rows, " | ") : "no rows";
      attempts.push(correct, stringify([...rows].reverse(), " → "), stringify(rows.slice(0, -1), " | "), `${correct}\nextra | extra`, scene.expected.columns.join(" | "));
      assert.equal(current.evaluateDatabaseAnswer(scene, correct).status, "correct", label);
      for (const start of [empty, { cells: [], shaped: true }]) {
        let progress = start;
        for (let i = 0; i < scene.expected.rows.length * scene.expected.columns.length + 1; i++) {
          current.databaseResultDraft(scene, progress);
          const cell = current.predictionCell(scene, progress);
          checks++;
          if (!cell) break;
          const result = current.evaluateDatabaseAnswer(scene, cell.value === null ? "NULL" : String(cell.value), progress);
          if (result.status === "correct" || !result.cells) break;
          progress = { cells: result.cells, shaped: !!result.shaped };
        }
      }
    } else if (scene.kind === "sql") {
      sqlScenes++;
      assert.ok((await evaluateDatabaseSql(plan, scene, scene.solution, execute)).code, label);
      current.databaseResultDraft(scene, empty);
      checks++;
      continue;
    }
    for (const attempt of attempts) {
      current.evaluateDatabaseAnswer(scene, attempt, empty);
      checks++;
    }
  }
}
assert.equal(course.lessons.length, 134);
console.log("DATABASE_LESSONS_CHECK", JSON.stringify({ lessons: course.lessons.length, scenes, sqlScenes, checks }));
