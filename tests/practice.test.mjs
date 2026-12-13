import assert from "node:assert/strict";
import test from "node:test";
import initSqlJs from "sql.js";
import { practiceLabs, practiceLevels, practiceRoute, practiceTopics, practiceTracks } from "../practice-catalog.js";
import { checkPracticeStep, expandPracticeTemplate, practiceInputLimit } from "../practice-check.js";
import { runSqliteLab } from "../practice-sqlite.js";
import { practiceGuidance, classifyPracticeError, practiceHintStatus, practiceJournalContext } from "../practice-feedback.js";
import { classifyGuidedError, guidedJournalContext } from "../guided-web-engine.js";
import { createWeeklyJournal } from "../weekly-coach.js";
import { normalizeProgress } from "../progress-sync-data.js";
import { createPracticeRunners } from "../practice-runners.js";

const sqlite = await initSqlJs();
const sql = request => runSqliteLab(sqlite, request);

test("practice runners accept a platform-specific SQLite worker factory", async () => {
  let created = 0;
  let worker;
  const runners = createPracticeRunners(undefined, () => {
    created++;
    worker = {
      onmessage: null,
      onerror: null,
      postMessage(message) {
        queueMicrotask(() => this.onmessage({ data: { id: message.id, result: { columns: ["Name"], rows: [["Mariam"]] } } }));
      },
      terminate() {}
    };
    return worker;
  });

  assert.deepEqual(await runners.sql({ query: "SELECT Name FROM Students;" }), {
    columns: ["Name"],
    rows: [["Mariam"]]
  });
  assert.equal(created, 1);
  runners.stop();
});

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
      assert.ok(practiceGuidance(lab, step).every(pair => pair.length === 2 && pair.every(Boolean)),
        lab.id + "/" + step.id + " guidance");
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

test("equivalent JavaScript and Angular fragments tolerate formatting and preserve the required behavior", async () => {
  const cases = [
    ["js-object-field", 'output["textContent"] = (product["name"])'],
    ["js-map-values", "output.textContent = values.map(n => { return (2 * n) }).join(', ') // same display"],
    ["ticket-total", 'total.textContent = 35 * quantity', "multiply"],
    ["js-stock-branch", 'output.textContent = (0 < stock) ? "Available" : "Sold out"'],
    ["ng-group-submit", '<form (ngSubmit)="save()" [formGroup]=\'form\'></form>'],
    ["ng-pass-input", '<app-card [title]="name"></app-card>'],
    ["ng-typed-title", "/* entry */ const title: string = 'Workshop'"]
  ];
  for (const [id, answer, stepId = "apply"] of cases) {
    const lab = practiceLabs.find(item => item.id === id);
    const step = lab.steps.find(item => item.id === stepId);
    assert.equal((await checkPracticeStep(lab, step, answer, {}, {})).code, answer, id);
  }
  const lab = practiceLabs.find(item => item.id === "ng-group-submit");
  const wrong = '<form (ngsubmit)="save()" [formGroup]="form"></form>';
  assert.ok((await checkPracticeStep(lab, lab.steps[1], wrong, {}, {})).error);
});

for (const stepId of ["filter", "order"]) {
  test("student score boundary rejects too-wide or too-narrow filters in " + stepId, async () => {
    const lab = practiceLabs.find(item => item.id === "student-filter");
    const step = lab.steps.find(item => item.id === stepId);
    const order = stepId === "order" ? " ORDER BY Score DESC" : "";
    const query = predicate => "SELECT Name, Score FROM Students WHERE " + predicate + order + ";";

    for (const predicate of ["Score >= 75", "Score >= 79"]) {
      const result = await checkPracticeStep(lab, step, query(predicate), {}, { sql });
      assert.ok(result.error, predicate);
      assert.equal(result.evidence.caseNumber, 2, predicate);
    }

    const tooNarrow = await checkPracticeStep(lab, step, query("Score > 80"), {}, { sql });
    assert.ok(tooNarrow.error);
    assert.equal(tooNarrow.evidence.caseNumber, 1);

    for (const predicate of ["Score >= 80", "Score > 79", "80 <= Score"]) {
      const answer = query(predicate);
      assert.equal((await checkPracticeStep(lab, step, answer, {}, { sql })).code, answer);
    }
  });
}

test("SQL reports the result that failed on a subsequent case, and identifies a missing column", async () => {
  const lab = practiceLabs.find(item => item.id === "sql-sold-out");
  const step = lab.steps[1];
  const partial = await checkPracticeStep(lab, step, "SELECT Title FROM Books WHERE Id = 3", {}, { sql });
  assert.equal(partial.evidence.caseNumber, 2);
  assert.deepEqual(partial.result.rows, [["JavaScript"]]);
  assert.match(partial.error[1], /1 rows.*2/);
  const nameError = await checkPracticeStep(lab, step, "SELECT BookTitle FROM Books", {}, { sql });
  assert.match(nameError.error[1], /column BookTitle/);
  assert.ok((await checkPracticeStep(lab, step, "SELECT b.Title FROM Books AS b WHERE 0 = b.Copies", {}, { sql })).code);
});

test("C# shows the failing input and actual output from the same test", async () => {
  const step = { kind: "csharp", template: "{{edit}}", cases: [
    { input: "2", output: "4" },
    { input: "3", output: "6" }
  ] };
  const lab = { steps: [step] };
  const runner = { csharp: async (_, input) => ({ ok: true, output: input === "2" ? "4 \r\n" : "8\n" }) };
  const result = await checkPracticeStep(lab, step, "Console.WriteLine(value * 2);", {}, runner);
  assert.deepEqual(result.evidence, { caseNumber: 2, input: "3" });
  assert.deepEqual(result.result, { text: "8" });
  assert.match(result.error[1], /output line 1/);
});

test("new Angular, JavaScript and CSS snippets check their model answer and reject an unrelated line", async () => {
  const kinds = new Set(["angular", "js", "css"]);
  for (const lab of practiceLabs) {
    for (const step of lab.steps?.filter(step => kinds.has(step.kind) && step.id === "apply") || []) {
      const answer = step.canonical || step.example;
      assert.ok((await checkPracticeStep(lab, step, answer, {}, {})).code, lab.id);
      if (step.kind === "angular") {
        const variant = answer.replace(/"([^"]*)"/g, "'$1'").replace(/;$/, "");
        assert.ok((await checkPracticeStep(lab, step, "\n  " + variant + "\n", {}, {})).code, lab.id + " formatted");
      }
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

test("Practice attempts, errors, recoveries, and hints record into weeklyJournal without learner source code", () => {
  const values = new Map();
  const storage = { getItem: k => values.get(k) ?? null, setItem: (k, v) => values.set(k, String(v)) };
  let clock = Date.UTC(2026, 11, 8, 12);
  const journal = createWeeklyJournal({ storage, clock: () => clock });

  const sqlLab = practiceLabs.find(item => item.id === "sql-sold-out");
  const sqlStep = sqlLab.steps[1];
  const sqlCtx = practiceJournalContext(sqlLab, sqlStep, "en", "database");
  assert.equal(sqlCtx.track, "database");
  assert.equal(classifyPracticeError(sqlStep, { diagnostic: "no such column: BookTitle" }, "SELECT BookTitle FROM Books"), "name");
  journal.record("default", sqlCtx, "attempt", { passed: false, errorType: "name" });
  clock += 2000;
  journal.record("default", sqlCtx, "attempt", { passed: true });
  journal.record("default", sqlCtx, "hint", { stage: 1 });

  const csLab = practiceLabs.find(item => item.track === "csharp");
  const csStep = csLab.steps.find(s => s.kind === "csharp");
  const csCtx = practiceJournalContext(csLab, csStep, "ar", "csharp");
  assert.equal(classifyPracticeError(csStep, { diagnostic: "error CS0029: Cannot implicitly convert" }, "int x = \"a\";"), "type");
  assert.equal(classifyPracticeError(csStep, { diagnostic: "error CS0103: The name 'foo' does not exist" }, "foo();"), "name");
  assert.equal(classifyPracticeError(csStep, { error: ["", "mismatch"] }, "Console.WriteLine(1);"), "output");
  assert.equal(classifyPracticeError(csStep, { error: ["", "Enter the code for this step."] }, "   "), "empty");
  journal.record("default", csCtx, "attempt", { passed: false, errorType: "type" });
  clock += 2000;
  journal.record("default", csCtx, "hint", { stage: 2 });

  const jsLab = practiceLabs.find(item => item.id === "js-object-field");
  const jsStep = jsLab.steps.find(s => s.kind === "js");
  const jsCtx = practiceJournalContext(jsLab, jsStep, "en", "js");
  assert.equal(classifyPracticeError(jsStep, { error: ["", "Check the statement, brackets, and quotes."] }, "secret_code("), "delimiter");
  journal.record("default", jsCtx, "attempt", { passed: false, errorType: "delimiter" });
  clock += 2000;
  journal.record("default", jsCtx, "attempt", { passed: true });

  const choiceStep = sqlLab.steps[0];
  const choiceCtx = practiceJournalContext(sqlLab, choiceStep, "ar", practiceTracks[sqlLab.track].reward);
  assert.equal(choiceCtx.track, "database");
  assert.equal(classifyPracticeError(choiceStep, {}, ""), "concept");
  journal.record("default", choiceCtx, "attempt", { passed: false, errorType: "concept" });

  const summary = journal.summary("default");
  assert.equal(summary.tasks, 4);
  assert.equal(summary.attempts, 6);
  assert.equal(summary.passedTasks, 2);
  assert.equal(summary.recovered, 2);
  assert.equal(summary.hints, 2);
  assert.ok(summary.focus);

  const stored = [...values.values()].join("");
  assert.doesNotMatch(stored, /BookTitle|secret_code|Console\.WriteLine/);
});

test("Guided Web attempts, error classification, and hints integrate with weeklyJournal and sync", () => {
  const values = new Map();
  const storage = { getItem: k => values.get(k) ?? null, setItem: (k, v) => values.set(k, String(v)) };
  let clock = Date.UTC(2026, 11, 8, 12);
  const journal = createWeeklyJournal({ storage, clock: () => clock });

  const cssStep = { id: "width", phase: "css", kind: "css", title: ["عرض البطاقة", "Card width"] };
  const decisionCtx = guidedJournalContext(cssStep, "Card width", true);
  assert.deepEqual(decisionCtx, { track: "css", lessonId: "guided-invitation", stepId: "width-decision", publicConcept: "Card width", activity: "choice" });
  journal.record("default", decisionCtx, "attempt", { passed: false, errorType: "concept" });
  clock += 2000;
  journal.record("default", decisionCtx, "attempt", { passed: true });

  const cssCtx = guidedJournalContext(cssStep, "Card width", false);
  assert.equal(classifyGuidedError(cssStep, ["", "Write one declaration for max-width with a colon before the value."], "max-width 360px"), "syntax");
  assert.equal(classifyGuidedError(cssStep, ["", "Try a value in the range 260px - 420px."], "max-width: 100px;"), "output");
  journal.record("default", cssCtx, "attempt", { passed: false, errorType: "syntax" });
  clock += 2000;
  journal.record("default", cssCtx, "attempt", { passed: true });
  journal.record("default", cssCtx, "hint", { stage: 1 });

  const htmlStep = { id: "title", phase: "html", kind: "html", title: ["العنوان", "Title"] };
  assert.equal(classifyGuidedError(htmlStep, ["", "Write one h1 element with an opening and closing tag."], "<h1>Hi"), "delimiter");
  const jsStep = { id: "js-button", phase: "js", kind: "js", title: ["الزر", "Button"] };
  assert.equal(classifyGuidedError(jsStep, ["", "Store details-button in button with document.querySelector."], "const btn = null;"), "name");
  journal.record("default", guidedJournalContext(jsStep, "Button"), "attempt", { passed: false, errorType: "name" });

  const summary = journal.summary("default");
  assert.equal(summary.tasks, 3);
  assert.equal(summary.recovered, 2);
  assert.equal(summary.hints, 1);

  const rawEvents = JSON.parse(values.get("learnstep-weekly-v1:default"));
  const cleaned = normalizeProgress({ assessments: rawEvents }, clock + 1000).assessments;
  assert.equal(cleaned.length, rawEvents.length);
});

test("practiceHintStatus reports hidden when disabled, loading/ready states, local selection, and failed fallback", () => {
  assert.deepEqual(practiceHintStatus("off", false), { hidden: true, text: null });
  assert.deepEqual(practiceHintStatus("failed", false), { hidden: true, text: null });
  assert.equal(practiceHintStatus("standby", true).hidden, false);
  assert.equal(practiceHintStatus("loading", true).hidden, false);
  assert.equal(practiceHintStatus("ready", true).hidden, false);
  assert.deepEqual(practiceHintStatus("ready", true, "fallback"), { hidden: true, text: null });
  assert.match(practiceHintStatus("ready", true, "local").text[1], /local model/i);
  const failed = practiceHintStatus("failed", true);
  assert.equal(failed.hidden, false);
  assert.match(failed.text[1], /could not start/i);
});

test("M2/M3: CSS, JS, and Angular validators accept valid equivalents and reject close-wrong/empty attempts", async () => {
  const passCases = [
    ["css-font-weight", "font-weight: bold;"],
    ["css-grid-columns", "grid-template-columns: repeat(2, 1fr);"],
    ["css-grid-span", "grid-column: 1 / span 2;"],
    ["css-overflow-wrap", "overflow-wrap: break-word;"],
    ["css-margin", "margin-bottom: 12px;"],
    ["css-padding", "padding: 1rem;"],
    ["css-border", "border: 2px solid #008080;"],
    ["css-border", "border: 2px solid teal !important;"],
    ["reading-card", "line-height: 1.7;", "leading"],
    ["js-show-message", "output.textContent = `${message}`;"],
    ["js-show-message", "output.innerText = message;"],
    ["js-add-prices", "output.textContent = second + first;"],
    ["js-convert-input", "output.textContent = parseInt(raw, 10) + 2;"],
    ["js-stock-branch", 'if (stock > 0) { output.textContent = "Available"; } else { output.textContent = "Sold out"; }'],
    ["js-last-item", "output.textContent = tasks.at(-1);"],
    ["js-count-clicks", 'button.addEventListener("click", () => { count++; output.textContent = count; });'],
    ["js-map-values", 'output.textContent = values.map(v => v + v).join(", ");'],
    ["js-promise-then", "pending.then(v => output.textContent = v);"],
    ["faq", "answer.hidden = answer.hidden ? false : true;", "toggle"],
    ["faq", 'button.setAttribute("aria-expanded", (!answer.hidden).toString());', "expose"],
    ["ng-typed-title", 'let title: string = "Workshop";'],
    ["ng-typed-array", 'const rooms: Array<string> = ["East", "West"];'],
    ["ng-movie-interface", "interface Movie { title: string; id: number; }"],
    ["ng-typed-function", "function double(x: number): number { return x * 2; }"],
    ["ng-increment-count", "this.count.update(v => v + 1);"],
    ["ng-required-form-control", 'name = new FormControl("", [Validators.required]);'],
    ["ng-render-title", "<p>{{ this.title }}</p>"],
    ["ng-disabled-binding", '<button [disabled]="busy" type="button">Save</button>'],
    ["ng-if-available", "@if (available === true) { <p>Open</p> }"],
    ["ng-for-track-id", "@for (x of items; track x.id) { <p>{{ x.name }}</p> }"]
  ];
  for (const [id, code, stepId = "apply"] of passCases) {
    const lab = practiceLabs.find(item => item.id === id);
    const step = lab.steps.find(item => item.id === stepId);
    const res = await checkPracticeStep(lab, step, code, {}, {});
    assert.ok(res.code, `Expected ${id}/${stepId} to accept: ${code}`);
  }
  const rejectCases = [
    ["css-font-weight", "font-weight: 400;"],
    ["css-border", "border: 2px solid red;"],
    ["js-add-prices", "output.textContent = first - second;"],
    ["js-add-prices", "   "],
    ["js-stock-branch", 'output.textContent = stock > 0 ? "Sold out" : "Available";'],
    ["ng-typed-title", "const title: number = 10;"],
    ["ng-for-track-id", "@for (x of items; track x.name) { <p>{{ x.name }}</p> }"]
  ];
  for (const [id, code, stepId = "apply"] of rejectCases) {
    const lab = practiceLabs.find(item => item.id === id);
    const step = lab.steps.find(item => item.id === stepId);
    const res = await checkPracticeStep(lab, step, code, {}, {});
    assert.ok(res.error, `Expected ${id}/${stepId} to reject: ${code}`);
  }
});

test("M3: pure SQL drills reject hardcoded literals on case 2, return expected output, and C#/Combined have distinct multi-case outputs", async () => {
  // Hardcoded SQL fails case 2 on previously single-case drill
  const budgetLab = practiceLabs.find(item => item.id === "sql-below-budget");
  const budgetStep = budgetLab.steps[1];
  const hardcoded = await checkPracticeStep(budgetLab, budgetStep, "SELECT 'HTML Basics', 50 UNION ALL SELECT 'SQL Starter', 60;", {}, { sql });
  assert.equal(hardcoded.evidence.caseNumber, 2);
  assert.ok(hardcoded.expected?.rows?.length >= 2);
  // sql-sold-out rejects wrong column alias
  const soldOut = practiceLabs.find(item => item.id === "sql-sold-out");
  const wrongAlias = await checkPracticeStep(soldOut, soldOut.steps[1], "SELECT Title AS WrongCol FROM Books WHERE Copies = 0;", {}, { sql });
  assert.ok(wrongAlias.error);
  // Write-bridge SQL error preserves caseNumber & params, and success attaches params
  const workshop = practiceLabs.find(item => item.id === "workshop-registration");
  const insertStep = workshop.steps.find(s => s.id === "insert");
  const submitStep = workshop.steps.find(s => s.id === "submit");
  const okRun = await checkPracticeStep(workshop, submitStep, "Console.WriteLine(guest.Trim());", { insert: insertStep.example }, {
    sql,
    csharp: async (_, input) => ({ ok: true, output: input.trim() + "\n" })
  });
  assert.ok(okRun.code);
  assert.deepEqual(okRun.result.params, { "@name": "Hana" });
  const sqlErrRun = await checkPracticeStep(workshop, submitStep, "Console.WriteLine(guest.Trim());", { insert: "INSERT INTO MissingTable VALUES (@name);" }, {
    sql,
    csharp: async (_, input) => ({ ok: true, output: input.trim() + "\n" })
  });
  assert.equal(sqlErrRun.evidence.caseNumber, 1);
  assert.deepEqual(sqlErrRun.evidence.params, { "@name": "Hana" });
  // All 149 C# practice steps have distinct outputs across cases
  for (const lab of practiceLabs) {
    for (const step of lab.steps || []) {
      if (step.kind === "csharp" && Array.isArray(step.cases) && step.cases.length >= 2) {
        const distinct = new Set(step.cases.map(c => c.output));
        assert.ok(distinct.size > 1, `Duplicate outputs across all cases in ${lab.id}/${step.id}`);
      }
    }
  }
});

test("HTML source validation identifies unclosed, mismatched and duplicate tags or attributes", async () => {
  const { htmlSyntaxError } = await import("../html-answer-check.js");
  assert.match(htmlSyntaxError("<h1>Workshop")[1], /Missing closing tag <\/h1>/);
  assert.match(htmlSyntaxError('<button id="a" ID="b">A</button>')[1], /attribute id is repeated/);
  assert.ok(htmlSyntaxError("<div><p>Hello</div>"));
  assert.ok(htmlSyntaxError("<h1/>"));
  assert.equal(htmlSyntaxError('<img src="a.jpg" alt="A > B">'), undefined);
  assert.equal(htmlSyntaxError("<h1>Workshop</h1>"), undefined);
  for (const lab of practiceLabs) {
    for (const step of lab.steps || []) {
      if (step.kind === "html" && step.canonical) assert.equal(htmlSyntaxError(step.canonical), undefined, lab.id);
    }
  }
});

test("practice hints prioritize the current validator error at both levels", () => {
  const lab = practiceLabs.find(lab => lab.id === "html-heading");
  const step = lab.steps[1];
  const error = ["وسم الإغلاق ناقص.", "Missing closing tag </h1>."];
  const hints = practiceGuidance(lab, step, { error });
  assert.deepEqual(hints[0], error);
  assert.match(hints[1][1], /Missing closing tag/);
  assert.equal(classifyPracticeError(step, { error }, "<h1>Workshop"), "delimiter");
  assert.notDeepEqual(practiceGuidance(lab, step)[0], error);
});
