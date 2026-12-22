import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import initSqlJs from "sql.js";
import { practiceLabs } from "../src/app/features/practice/engine/practice-catalog.ts";
import { runSqliteLab } from "../src/app/features/practice/engine/practice-sqlite.ts";
import * as current from "../src/app/features/practice/practice-check.ts";
import * as feedback from "../src/app/features/practice/practice-feedback.ts";

const { practiceGuidance } = feedback;
const db = await initSqlJs();
const sql = request => runSqliteLab(db, request);
const dom = new JSDOM("");
const prior = globalThis.document;
let comparisons = 0;
let web = 0;
let sqlSteps = 0;
let csharp = 0;

const checkOne = async (lab, step, code, snippets, runners) => {
  const a = await current.checkPracticeStep(lab, step, code, snippets, runners);
  comparisons++;
  if (a.error) assert.deepEqual(practiceGuidance(lab, step, a)[0], a.error);
  feedback.classifyPracticeError(step, a, code);
  return a;
};

try {
  for (const lab of practiceLabs.filter(l => !l.href)) {
    const snippets = {};
    for (const step of lab.steps) {
      assert.ok(Array.isArray(feedback.practiceGuidance(lab, step, null)));
      assert.ok(feedback.practiceJournalContext(lab, step, "ar").track);
      const source = step.canonical ?? step.example;
      const reference = Array.isArray(source) ? source[1] : source;
      assert.equal(typeof current.practiceStarter(step, snippets), "string");
      if (!["html", "css", "js", "angular", "sql", "csharp"].includes(step.kind)) continue;
      const label = `${lab.id}/${step.id}`;
      assert.equal(typeof reference, "string", label);
      globalThis.document = step.kind === "html" ? dom.window.document : prior;
      assert.ok((await checkOne(lab, step, " ", snippets, { sql })).error, label);
      assert.ok((await checkOne(lab, step, "x".repeat(1601), snippets, { sql })).error, label);
      if (step.kind === "csharp") {
        csharp++;
        snippets[step.id] = reference;
        continue;
      }
      if (step.kind === "sql") sqlSteps++;
      else web++;
      for (const candidate of new Set([reference, step.kind === "sql" ? `/* equivalent */\n${reference}` : ` \n${reference}\n `])) {
        assert.ok((await checkOne(lab, step, candidate, snippets, { sql })).code, label);
      }
      await checkOne(lab, step, step.kind === "sql" ? "SELECT 999999;" : reference.slice(0, Math.floor(reference.length / 2)), snippets, { sql });
      snippets[step.id] = reference;
    }
  }
  const lab = { id: "synthetic-csharp", title: ["تمرين اختبار", "Test exercise"], steps: [] };
  const step = { id: "edit", title: ["اختبار", "Test"], task: ["راجع الناتج", "Check output"], kind: "csharp", template: "class Test {\n{{edit}}\n}", cases: [{ input: "2", output: "4" }] };
  for (const program of [
    { ok: true, output: "4\n" },
    { ok: true, output: "5" },
    { ok: false, diagnostics: [{ id: "CS1002", severity: "Error", line: 3, column: 1, message: "; expected" }] },
    { ok: false, diagnostics: [{ id: "CS0103", severity: "Error", line: 2, column: 1, message: "name missing" }] }
  ]) {
    await checkOne(lab, step, "int n=2;", {}, { csharp: async () => program });
  }
  for (const kind of ["sql", "csharp"]) {
    const result = await checkOne(lab, { ...step, kind, cases: [] }, "invalid", {}, { sql() { throw Error("must not run"); }, csharp() { throw Error("must not run"); } });
    assert.ok(result.error && !result.code);
  }
} finally {
  globalThis.document = prior;
  dom.window.close();
}
assert.ok(web > 0 && sqlSteps > 0 && csharp > 0);
console.log("PRACTICE_CHECK", JSON.stringify({ comparisons, web, sqlSteps, csharpReferenceStepsNotExecuted: csharp }));
