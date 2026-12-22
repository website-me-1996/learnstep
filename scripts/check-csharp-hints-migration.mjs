import assert from "node:assert/strict";
import { practiceLabs } from "../src/app/features/practice/engine/practice-catalog.ts";
import * as next from "../src/app/features/practice/csharp-hints.ts";

let steps = 0;
let checks = 0;
const run = input => {
  const result = next.buildCsharpHintOptions(input);
  assert.ok(result && Array.isArray(result.fallback), `${input.lab?.id}/${input.step?.id}`);
  checks++;
};

for (const lab of practiceLabs.filter(l => !l.href && l.steps.some(s => s.kind === "csharp"))) {
  const snippets = {};
  for (const step of lab.steps) {
    steps++;
    const source = step.example ?? step.canonical ?? "";
    const code = Array.isArray(source) ? source[1] : source;
    for (const stage of [1, 2]) {
      for (const userCode of ["", step.starter ?? "", typeof code === "string" ? code.slice(0, 30) : ""]) {
        run({ lab, step, snippets, stage, userCode });
      }
      if (step.kind === "csharp") {
        for (const attempt of [
          { error: ["خطأ في الصياغة", "Syntax error"], diagnostics: [{ id: "CS1002", learnerLine: 1, learnerColumn: 10, message: "; expected" }] },
          { error: ["اسم غير معروف", "Unknown name"], diagnostics: [{ id: "CS0103", learnerLine: 1, learnerColumn: 1, message: "The name 'missingName' does not exist in the current context" }] },
          { error: ["ناتج مختلف", "Output differs"], result: { text: "wrong" }, expected: { text: step.cases?.[0]?.output ?? "5" } }
        ]) {
          run({ lab, step, stage, snippets, userCode: "int count = 1", attempt });
        }
      }
    }
    if (typeof code === "string") snippets[step.id] = code;
  }
}
for (const language of ["ar", "en"]) {
  for (const text of ["", "راجع قيمة المتغير count في السطر الأول قبل الطباعة.", "Check the count variable before printing the value.", "Use int count = 5; to fix the output.", "https://example.org/count", "<b>count</b>", "Check the count variable before printing the value.\nNext line"]) {
    const ctx = { language, anchors: ["count"], example: "int count = 5;", prior: [] };
    assert.equal(typeof next.usableCsharpNarration(text, ctx), "boolean");
    checks++;
  }
}
assert.ok(steps > 0);
console.log("CSHARP_HINT_CHECK", JSON.stringify({ steps, checks }));
