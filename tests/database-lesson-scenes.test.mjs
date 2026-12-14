import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import initSqlJs from "sql.js";
import { runSqliteLab } from "../practice-sqlite.js";
import { databaseLessonBinding } from "../database-lesson-catalog.js";
import { prepareDatabaseLesson, evaluateDatabaseSql, sqlClauses } from "../database-lesson-plan.js";
import { databaseLessonVerification, databaseResultDraft, databaseVisualRecord, evaluateDatabaseAnswer, isDatabaseSceneVerified, predictionCell } from "../database-lesson-answer.js";
import { databaseTutorMessages } from "../database-lesson-coach.js";

const file = await readFile(new URL("../database-lessons.json", import.meta.url));
const { lessons } = JSON.parse(file);
const sql = await initSqlJs();
const execute = async request => runSqliteLab(sql, request);
const pilot = await prepareDatabaseLesson(lessons[68], execute);
const scene = id => pilot.scenes.find(item => item.id === id);
const untouched = { shaped: false, cells: [] };

test("every lesson has a visual binding and the original curriculum stays in order", async () => {
  assert.equal(lessons.length, 124);
  assert.deepEqual(file, await readFile(new URL("../public/database-lessons.json", import.meta.url)));
  assert.equal(lessons.filter(databaseLessonBinding).length, lessons.length);
  assert.equal(databaseLessonBinding(lessons[0]).operation, "decision");
  assert.equal(databaseLessonBinding(lessons[42]).operation, "foundation");
  for (const [index, lesson] of lessons.entries()) assert.equal(lesson.legacyId, "database:" + index);
});

test("every lesson prepares with bilingual guidance and a recap, and SQL lessons accept their reference program", async () => {
  for (const lesson of lessons) {
    const plan = await prepareDatabaseLesson(lesson, execute);
    assert.ok(plan.scenes.length, lesson.id);
    assert.ok(plan.recap.length === 2 && plan.recap.every(Boolean), lesson.id);
    assert.equal(new Set(plan.scenes.map(scene => scene.id)).size, plan.scenes.length, lesson.id);
    if (plan.binding.original) assert.equal(plan.binding.sql, lesson.code);
    for (const scene of plan.scenes) {
      assert.ok(scene.prompt.every(Boolean), lesson.id + "/" + scene.id);
      assert.ok(scene.tables.every(table => table.columns && table.rows), lesson.id + "/" + scene.id);
      if (scene.kind === "choice") {
        assert.ok(scene.options.length >= 2);
        assert.equal(evaluateDatabaseAnswer(scene, scene.correct).status, "correct", lesson.id);
        for(const label of scene.options[scene.correct])assert.equal(evaluateDatabaseAnswer(scene, "  "+label+"  ").status,"correct",lesson.id+"/"+scene.id+" choice label");
        for(const label of scene.aliases?.[scene.correct]||[])assert.equal(evaluateDatabaseAnswer(scene,label).status,"correct",lesson.id+"/"+scene.id+" alias");
        for(let i=0;i<scene.options.length;i++)if(i!==scene.correct)assert.notEqual(evaluateDatabaseAnswer(scene,i).status,"correct",lesson.id+"/"+scene.id+" wrong choice");
      } else if(scene.kind==="cell"){
        for(const value of [scene.expected,...(scene.alternatives||[])])assert.equal(evaluateDatabaseAnswer(scene,"  "+String(value)+"  ").status,"correct",lesson.id+"/"+scene.id+" cell");
      } else if(scene.kind==="predict"){
        const rows=scene.expected.rows;
        const written=(items,separator)=>items.map(row=>row.map(value=>value===null?"NULL":String(value)).join(separator)).join("\n");
        const variants=rows.length?[written(rows," | "),written(scene.ordered?rows:[...rows].reverse()," → ")]:["no rows","لا يوجد"];
        for(const variant of variants)assert.equal(evaluateDatabaseAnswer(scene,variant,untouched).status,"correct",lesson.id+"/"+scene.id+" prediction "+variant);
      } else if (scene.kind === "sql") {
        assert.ok(plan.binding.task?.every(Boolean), lesson.id);
        assert.ok((await evaluateDatabaseSql(plan, scene, "", execute)).error, lesson.id);
        assert.ok((await evaluateDatabaseSql(plan, scene, scene.solution, execute)).code, lesson.id);
        const variant="/* equivalent */\n"+scene.solution.replace(/^[a-z]+/i,word=>word.toLowerCase());
        assert.ok((await evaluateDatabaseSql(plan, scene, variant, execute)).code,lesson.id+"/"+scene.id+" alternative SQL");
      }
    }
  }
});

test("new queries demonstrate unmatched rows, NULL, recursion and an exclusive page boundary", async () => {
  const getPlan = number => prepareDatabaseLesson(lessons[number - 1], execute);
  const right = await getPlan(71);
  assert.deepEqual(right.scenes.find(item => item.id === "preserve-right").after.rows, [[null, "Testing"]]);
  const nullable = await getPlan(88);
  assert.deepEqual(nullable.scenes.find(item => item.id === "not-in-null").after.rows, []);
  assert.deepEqual(nullable.scenes.at(-1).expected.rows, [["Testing"]]);
  const tree = await getPlan(92);
  assert.equal(tree.scenes.find(item => item.id === "child").expected, 1);
  assert.deepEqual(tree.scenes.at(-1).expected.rows.map(row => row[0]), ["School", "Teaching", "Languages", "Administration"]);
  const keyset = await getPlan(108);
  assert.equal(keyset.scenes.find(item => item.id === "keyset-boundary").correct, 0);
  assert.deepEqual(keyset.scenes.at(-1).expected.rows.map(row => row[0]), [3, 4]);
});

test("INNER JOIN rejects a mismatched pair, then teaches one confirmed cell at a time", () => {
  const skip = scene("on-skip");
  const keep = scene("on-keep");
  assert.equal(evaluateDatabaseAnswer(skip, 0).status, "retry");
  assert.match(skip.retry[0], /2.*1/);
  assert.equal(evaluateDatabaseAnswer(skip, 1).status, "correct");
  assert.deepEqual(skip.after.rows, []);
  assert.equal(evaluateDatabaseAnswer(keep, 0).status, "correct");
  assert.deepEqual(keep.after.rows, [[2, 2]]);
  assert.equal(evaluateDatabaseAnswer(scene("joined-id"), "٢").status, "correct");
  assert.equal(evaluateDatabaseAnswer(scene("joined-name"), "Accesories").status, "correct");
  assert.equal(evaluateDatabaseAnswer(scene("read-join"), "كل صفوف الفئات مع Bag").status, "correct");
  assert.equal(evaluateDatabaseAnswer(scene("read-join"), "كل صفوف الفئات اللي رقمها 2").status, "retry");
  assert.ok(scene("read-join").full);
  assert.equal(scene("read-on").line, "ON c.id = p.category_id");
  assert.equal(evaluateDatabaseAnswer(scene("joined-name"), "لا أعرف").status, "clarify");
});

test("a verbal result shape opens named blanks without revealing unsolved values", () => {
  const predict = scene("predict");
  assert.deepEqual(databaseResultDraft(predict, untouched).rows, []);
  const partial = evaluateDatabaseAnswer(predict, "كل منتج اسمه مع اسم فئته", untouched);
  assert.equal(partial.status, "partial");
  assert.ok(partial.shaped);
  const visible = databaseResultDraft(predict, partial);
  assert.deepEqual(visible.rows, [["Pen", null], ["Notebook", null], ["Bag", null], ["Bottle", null]]);
  assert.deepEqual(predictionCell(predict, partial), { rowIndex: 0, columnIndex: 1, value: "Stationery" });
  const filled = evaluateDatabaseAnswer(predict, "stationary", partial);
  assert.equal(filled.status, "partial");
  assert.deepEqual(databaseResultDraft(predict, filled).rows[0], ["Pen", "Stationery"]);
  assert.equal(predictionCell(predict, filled).rowIndex, 1);
  assert.equal(evaluateDatabaseAnswer(predict, "Wrong", filled).status, "retry");
  assert.deepEqual(filled.cells, ["0:1"]);
  assert.equal(evaluateDatabaseAnswer(predict, "Bottle-Accessories / Bag - accessories / Pen - Stationery / Notebook - Stationery", untouched).status, "correct");
  assert.equal(evaluateDatabaseAnswer(predict, "Bottle-Accessories / Bag - Accessories / Pen - Stationery / Notebook - Stationery / Extra - Stationery", untouched).status, "extra");
});

test("prediction preserves row order when the query asks for it and accepts a complete alternate query", async () => {
  const ordered = await prepareDatabaseLesson(lessons[57], execute);
  const predict = ordered.scenes.find(step => step.kind === "predict");
  assert.equal(evaluateDatabaseAnswer(predict, predict.expected.rows.slice().reverse().map(row => row.join(" | ")).join("\n"), untouched).status, "order");
  const write = scene("write");
  const equivalent = "SELECT p.product_name, c.name FROM products AS p INNER JOIN categories AS c ON p.category_id = c.id;";
  assert.ok((await evaluateDatabaseSql(pilot, write, equivalent, execute)).code);
  const cross = "SELECT p.product_name, c.name FROM products AS p CROSS JOIN categories AS c;";
  assert.ok((await evaluateDatabaseSql(pilot, write, cross, execute)).error);
  assert.ok((await evaluateDatabaseSql(pilot, write, "DELETE FROM products", execute)).error);
});

test("reopened scenes keep a bounded draft and checked cells on the current step", () => {
  const index = pilot.scenes.findIndex(scene => scene.id === "predict");
  const answers = Object.fromEntries(pilot.scenes.slice(0, index).map(step => [step.id, { state: "correct" }]));
  answers.predict = { draft: "Access", shaped: true, cells: ["0:1", "700:4", "0:1"] };
  const reopened = databaseVisualRecord(pilot, { revision: pilot.revision, cursor: index, answers });
  assert.equal(reopened.cursor, index);
  assert.equal(reopened.answers.predict.draft, "Access");
  assert.deepEqual(reopened.answers.predict.cells, ["0:1"]);
  assert.deepEqual(databaseResultDraft(scene("predict"), reopened.answers.predict).rows[0], ["Pen", "Stationery"]);
});

test("top-level SQL clauses ignore nested keywords and model replies use a separate system context", () => {
  const clauses = sqlClauses("WITH Paid AS (SELECT Id FROM Orders WHERE Status = 'paid') SELECT COUNT(*) FROM Paid;");
  assert.equal(clauses.FROM.body, "Paid");
  assert.equal(clauses.WHERE, undefined);
  const messages = databaseTutorMessages({ lessonId: pilot.lesson.id, stage: "on-skip", attempt: "مش فاهم", validation: "clarify" }, ["راجع العمود", "اقرأ الصف", "قارن الرقم"]);
  assert.equal(messages[0].role, "system");
  assert.match(messages[0].content, /validator owns the result/);
  assert.equal(messages[1].role, "user");
  assert.match(messages[1].content, /database-069-inner-join/);
  assert.match(messages[1].content, /مش فاهم/);
});

test("databaseLessonVerification requires state === 'correct' on every scene and preserves legacy solution records", () => {
  assert.equal(isDatabaseSceneVerified({ state: "correct" }), true);
  assert.equal(isDatabaseSceneVerified({ state: "solution" }), false);
  assert.equal(isDatabaseSceneVerified({ state: "" }), false);
  assert.equal(isDatabaseSceneVerified(null), false);

  const allSolution = {
    answers: Object.fromEntries(pilot.scenes.map(step => [step.id, { state: "solution" }]))
  };
  assert.deepEqual(databaseLessonVerification(pilot, allSolution), {
    verified: false,
    unverifiedCount: pilot.scenes.length,
    firstUnverifiedIndex: 0
  });

  const mixed = {
    answers: Object.fromEntries(pilot.scenes.map((step, index) => [step.id, { state: index === 2 ? "solution" : "correct" }]))
  };
  assert.deepEqual(databaseLessonVerification(pilot, mixed), {
    verified: false,
    unverifiedCount: 1,
    firstUnverifiedIndex: 2
  });

  const allCorrect = {
    answers: Object.fromEntries(pilot.scenes.map(step => [step.id, { state: "correct" }]))
  };
  assert.deepEqual(databaseLessonVerification(pilot, allCorrect), {
    verified: true,
    unverifiedCount: 0,
    firstUnverifiedIndex: -1
  });

  const restored = databaseVisualRecord(pilot, {
    revision: pilot.revision,
    cursor: 0,
    answers: allSolution.answers
  });
  for (const step of pilot.scenes) assert.equal(restored.answers[step.id].state, "solution");
});
