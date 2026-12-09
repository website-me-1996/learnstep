import assert from "node:assert/strict";
import test from "node:test";
import initSqlJs from "sql.js";
import { practiceLabs, practiceLevels, practiceRoute, practiceTopics, practiceTracks } from "../practice-catalog.js";
import { checkPracticeStep, expandPracticeTemplate, practiceInputLimit } from "../practice-check.js";
import { runSqliteLab } from "../practice-sqlite.js";

const sqlite = await initSqlJs();
const sql = request => runSqliteLab(sqlite, request);

test("every practice exercise has a unique route and bilingual steps", () => {
  assert.equal(new Set(practiceLabs.map(practiceRoute)).size, practiceLabs.length);
  assert.equal(new Set(practiceLabs.map(lab => lab.id)).size, practiceLabs.length);
  for (const track of Object.keys(practiceTracks)) {
    const labs = practiceLabs.filter(lab => lab.track === track);
    assert.equal(labs.length, 70, track);
    assert.deepEqual(new Set(labs.map(lab => lab.level)), new Set(Object.keys(practiceLevels)), track);
  }
  for (const lab of practiceLabs.filter(lab => !lab.href)) {
    assert.ok(Object.hasOwn(practiceTopics, lab.topic), lab.id);
    assert.ok(lab.title.every(Boolean) && lab.goal.every(Boolean), lab.id);
    assert.ok(lab.steps.length >= 3);
    const ids = new Set();
    for (const step of lab.steps) {
      assert.ok(!ids.has(step.id));
      assert.equal(step.title.length, 2);
      assert.equal(step.task.length, 2);
      if (step.kind === "choice") {
        assert.ok(step.options[step.correct]?.every(Boolean), lab.id);
      } else if (step.kind !== "interact") {
        const example = step.example || step.canonical;
        assert.ok(example && [example].flat().every(answer => answer.length <= practiceInputLimit), lab.id);
        assert.ok(step.hint.every(Boolean), lab.id);
      }
      for (const dependency of [...(step.depends || []), step.starterFrom, step.bridge?.query].filter(Boolean)) {
        assert.ok(ids.has(dependency), lab.id + "/" + step.id + " depends on " + dependency);
      }
      ids.add(step.id);
    }
  }
});

test("new Angular, JavaScript and CSS snippets check their model answer and reject an unrelated line", async () => {
  const kinds = new Set(["angular", "js", "css"]);
  for (const lab of practiceLabs) {
    for (const step of lab.steps?.filter(step => kinds.has(step.kind) && step.id === "apply") || []) {
      const answer = step.canonical || step.example;
      assert.ok((await checkPracticeStep(lab, step, answer, {}, {})).code, lab.id);
      assert.ok((await checkPracticeStep(lab, step, "unrelated line", {}, {})).error, lab.id);
    }
  }
});

for (const lab of practiceLabs.filter(lab => lab.fixture)) {
  test("the " + lab.id + " sample SQL executes on SQLite", async () => {
    const snippets = {};
    for (const step of lab.steps.filter(step => step.kind === "sql")) {
      const checked = await checkPracticeStep(lab, step, step.example, snippets, { sql });
      assert.ok(checked.code, JSON.stringify(checked));
      snippets[step.id] = checked.code;
    }
  });
}

test("SQLite constraints and changed rows are checked in fresh databases", async () => {
  const lab = practiceLabs.find(lab => lab.id === "library-loans");
  const create = lab.steps.find(step => step.id === "create");
  const insert = lab.steps.find(step => step.id === "insert");
  const wrong = await checkPracticeStep(lab, create, "CREATE TABLE Loans(Id INTEGER PRIMARY KEY, BookId INTEGER);", {}, { sql });
  assert.ok(wrong.error);
  const unknownBook = await checkPracticeStep(lab, insert, "INSERT INTO Loans VALUES (1, 99);", { create: create.example }, { sql });
  assert.match(unknownBook.diagnostic, /FOREIGN KEY/);
  const right = await checkPracticeStep(lab, insert, insert.example, { create: create.example }, { sql });
  assert.deepEqual(right.result.rows, [[1, "CSS Layout"]]);
});

test("a parameter stays data and retains its apostrophe", () => {
  const lab = practiceLabs.find(lab => lab.id === "workshop-registration");
  const insert = lab.steps.find(step => step.kind === "sql");
  const result = sql({ fixture: lab.fixture, query: insert.example, params: { "@name": "O'Neil" }, verify: insert.verify });
  assert.deepEqual(result.rows.at(-1), [3, "O'Neil"]);
});

test("a later C# step includes prior learner code in the right context", () => {
  const lab = practiceLabs.find(lab => lab.id === "delivery-method");
  const context = expandPracticeTemplate(lab.steps.at(-1).template, {
    fee: "return subtotal < 200 ? 25 : 0;",
    edit: "Console.WriteLine(amount + DeliveryFee(amount));"
  });
  assert.match(context, /Console.WriteLine\(amount \+ DeliveryFee\(amount\)\)/);
  assert.match(context, /int DeliveryFee\(int subtotal\)\s*\{\s*return subtotal < 200 \? 25 : 0;/);
});
