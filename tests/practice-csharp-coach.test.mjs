import assert from "node:assert/strict";
import test from "node:test";
import { practiceLabs } from "../practice-catalog.js";
import { checkPracticeStep } from "../practice-check.js";
import { practiceGuidance, runnerFeedback } from "../practice-feedback.js";
import {
  buildCsharpHintOptions,
  diagnoseCsharpAttempt,
  usableCsharpNarration
} from "../practice-csharp-coach.js";

function findLabStep(labId, stepId) {
  const lab = practiceLabs.find(item => item.id === labId);
  assert.ok(lab, `Missing lab: ${labId}`);
  const step = lab.steps.find(item => item.id === stepId);
  assert.ok(step, `Missing step: ${labId}/${stepId}`);
  return { lab, step };
}

function normalizeHintOptions(result) {
  assert.ok(result && typeof result === "object", "buildCsharpHintOptions must return an object");
  const fallback = result.fallback ?? result.builtIn ?? result.defaultHint ?? result.primary;
  const options = result.options ?? [];
  const anchors = result.anchors ?? [];
  const textOf = item => {
    if (typeof item === "string") return item;
    if (Array.isArray(item)) return item[0] || item[1] || "";
    if (item && typeof item === "object") return item.ar || item.en || item.text || "";
    return "";
  };
  return {
    fallbackAr: Array.isArray(fallback) ? fallback[0] : (fallback?.ar ?? textOf(fallback)),
    fallbackEn: Array.isArray(fallback) ? fallback[1] : (fallback?.en ?? textOf(fallback)),
    options,
    textOf,
    anchors
  };
}

test("evaluateCsharp maps template diagnostics back to learnerLine and learnerColumn", async () => {
  // 1. ticket-receipt/total: line 1 prefix -> editStartLine === 2, editStartColumnOffset === 0
  {
    const { lab, step } = findLabStep("ticket-receipt", "total");
    const res = await checkPracticeStep(lab, step, "int total = quantity * 35", {}, {
      csharp: async () => ({
        ok: false,
        diagnostics: [{ id: "CS1002", severity: "Error", message: "; expected", line: 2, column: 28 }]
      })
    });
    assert.equal(res.editStartLine, 2);
    assert.equal(res.editStartColumnOffset, 0);
    assert.equal(res.diagnostics?.[0]?.templateLine, 2);
    assert.equal(res.diagnostics?.[0]?.learnerLine, 1);
    assert.equal(res.diagnostics?.[0]?.learnerColumn, 28);
  }

  // 2. Inline template in practice-expanded-csharp.js: static int Fee(int subtotal) { {{edit}} }
  {
    const { lab, step } = findLabStep("cs-shipping-method", "apply");
    const res = await checkPracticeStep(lab, step, "return subtotal < 100 ? 20 : 0", {}, {
      csharp: async () => ({
        ok: false,
        diagnostics: [{ id: "CS1002", severity: "Error", message: "; expected", line: 3, column: 62 }]
      })
    });
    assert.equal(res.editStartLine, 3);
    assert.equal(res.diagnostics?.[0]?.templateLine, 3);
    assert.equal(res.diagnostics?.[0]?.learnerLine, 1);
    assert.equal(res.diagnostics?.[0]?.learnerColumn, 62 - "static int Fee(int subtotal) { ".length);
  }

  // 3. Nested class method template: wallet-object/spend (edit starts at line 12 with 8 leading spaces)
  {
    const { lab, step } = findLabStep("wallet-object", "spend");
    const code = "if (amount <= 0 || amount > Balance) return false;\nBalance -= amount;\nreturn true;";
    const res = await checkPracticeStep(lab, step, code, {}, {
      csharp: async () => ({
        ok: false,
        diagnostics: [{ id: "CS0103", severity: "Error", message: "The name 'Balancee' does not exist", line: 13, column: 1 }]
      })
    });
    assert.equal(res.editStartLine, 12);
    assert.equal(res.editEndLine, 14);
    assert.equal(res.diagnostics?.[0]?.learnerLine, 2);
    assert.equal(res.diagnostics?.[0]?.learnerColumn, 1);
  }

  // 4. Downstream CS0103 in template (Console.WriteLine(total); at line 3 > editEndLine) maps back to learnerLine 1
  {
    const { lab, step } = findLabStep("ticket-receipt", "total");
    const res = await checkPracticeStep(lab, step, "int sum = quantity * 35;", {}, {
      csharp: async () => ({
        ok: false,
        diagnostics: [{ id: "CS0103", severity: "Error", message: "The name 'total' does not exist in the current context", line: 3, column: 19 }]
      })
    });
    assert.equal(res.diagnostics?.[0]?.templateLine, 3);
    assert.equal(res.diagnostics?.[0]?.learnerLine, 1);
  }
});

test("diagnoseCsharpAttempt pinpoints concrete syntax, type, name, and runtime errors without leaking step.example", () => {
  const { lab, step } = findLabStep("ticket-receipt", "total");
  const { lab: receiptLab, step: receiptStep } = findLabStep("ticket-receipt", "receipt");
  const { lab: avgLab, step: avgStep } = findLabStep("cs-fractional-average", "apply");

  const cases = [
    {
      name: "CS1002 missing semicolon",
      lab, step, snippets: {},
      userCode: "int total = quantity * 35",
      attempt: {
        error: ["err", "err"],
        diagnostic: "CS1002 · Line 2 · ; expected",
        diagnostics: [{ id: "CS1002", severity: "Error", message: "; expected", line: 2, templateLine: 2, learnerLine: 1, learnerColumn: 26 }]
      },
      expectedId: "CS1002",
      expectedKind: /^(?:delimiter|syntax)$/,
      expectedTextEn: /semicolon|;/i
    },
    {
      name: "CS0103 typo quantiy -> suggests quantity",
      lab, step, snippets: {},
      userCode: "int total = quantiy * 35;",
      attempt: {
        error: ["err", "err"],
        diagnostic: "CS0103 · Line 2 · The name 'quantiy' does not exist in the current context",
        diagnostics: [{ id: "CS0103", severity: "Error", message: "The name 'quantiy' does not exist in the current context", line: 2, templateLine: 2, learnerLine: 1, learnerColumn: 13 }]
      },
      expectedId: "CS0103",
      expectedKind: /^name$/,
      expectedTextEn: /quantity/
    },
    {
      name: "CS0117 Console.writeline -> suggests WriteLine",
      lab: receiptLab, step: receiptStep, snippets: { total: "int total = quantity * 35;" },
      userCode: 'Console.writeline($"Total: {total}");',
      attempt: {
        error: ["err", "err"],
        diagnostic: "CS0117 · Line 3 · 'Console' does not contain a definition for 'writeline'",
        diagnostics: [{ id: "CS0117", severity: "Error", message: "'Console' does not contain a definition for 'writeline'", line: 3, templateLine: 3, learnerLine: 1, learnerColumn: 9 }]
      },
      expectedId: "CS0117",
      expectedKind: /^(?:name|syntax)$/,
      expectedTextEn: /WriteLine/
    },
    {
      name: "CS0029 string into int",
      lab, step, snippets: {},
      userCode: 'int total = "35";',
      attempt: {
        error: ["err", "err"],
        diagnostic: "CS0029 · Line 2 · Cannot implicitly convert type 'string' to 'int'",
        diagnostics: [{ id: "CS0029", severity: "Error", message: "Cannot implicitly convert type 'string' to 'int'", line: 2, templateLine: 2, learnerLine: 1, learnerColumn: 13 }]
      },
      expectedId: "CS0029",
      expectedKind: /^type$/,
      expectedTextEn: /type|convert|int|string/i
    },
    {
      name: "CS0266 missing explicit cast",
      lab, step, snippets: {},
      userCode: "int total = quantity * 35.0;",
      attempt: {
        error: ["err", "err"],
        diagnostic: "CS0266 · Line 2 · Cannot implicitly convert type 'double' to 'int'. An explicit conversion exists",
        diagnostics: [{ id: "CS0266", severity: "Error", message: "Cannot implicitly convert type 'double' to 'int'. An explicit conversion exists", line: 2, templateLine: 2, learnerLine: 1, learnerColumn: 13 }]
      },
      expectedId: "CS0266",
      expectedKind: /^type$/,
      expectedTextEn: /double|int|cast|convert/i
    },
    {
      name: "CS0165 unassigned local variable",
      lab, step, snippets: {},
      userCode: "int total;\nint extra = total + 1;",
      attempt: {
        error: ["err", "err"],
        diagnostic: "CS0165 · Line 3 · Use of unassigned local variable 'total'",
        diagnostics: [{ id: "CS0165", severity: "Error", message: "Use of unassigned local variable 'total'", line: 3, templateLine: 3, learnerLine: 2, learnerColumn: 13 }]
      },
      expectedId: "CS0165",
      expectedKind: /^(?:name|syntax|type)$/,
      expectedTextEn: /total|assign|value/i
    },
    {
      name: "CS1022/CS8803 stray closing brace",
      lab, step, snippets: {},
      userCode: "int total = quantity * 35; }",
      attempt: {
        error: ["err", "err"],
        diagnostic: "CS1022 · Line 2 · Type or namespace definition, or end-of-file expected",
        diagnostics: [{ id: "CS1022", severity: "Error", message: "Type or namespace definition, or end-of-file expected", line: 2, templateLine: 2, learnerLine: 1, learnerColumn: 28 }]
      },
      expectedId: "CS1022",
      expectedKind: /^(?:delimiter|syntax)$/,
      expectedTextEn: /brace|\}|block/i
    },
    {
      name: "CS1010 unclosed string literal",
      lab: receiptLab, step: receiptStep, snippets: { total: "int total = quantity * 35;" },
      userCode: 'Console.WriteLine($"Total: {total});',
      attempt: {
        error: ["err", "err"],
        diagnostic: "CS1010 · Line 3 · Newline in constant",
        diagnostics: [{ id: "CS1010", severity: "Error", message: "Newline in constant", line: 3, templateLine: 3, learnerLine: 1, learnerColumn: 19 }]
      },
      expectedId: "CS1010",
      expectedKind: /^(?:delimiter|syntax)$/,
      expectedTextEn: /quote|string|"/i
    },
    {
      name: "Runtime DivideByZeroException",
      lab: avgLab, step: avgStep, snippets: {},
      userCode: "Console.WriteLine((a + b) / 0);",
      attempt: {
        error: ["err", "err"],
        diagnostic: "Unhandled exception. System.DivideByZeroException: Attempted to divide by zero.",
        diagnostics: []
      },
      expectedId: null,
      expectedKind: /^runtime$/,
      expectedTextEn: /zero|divide/i
    }
  ];

  for (const tc of cases) {
    const diag = diagnoseCsharpAttempt({
      lab: tc.lab,
      step: tc.step,
      userCode: tc.userCode,
      snippets: tc.snippets,
      attempt: tc.attempt,
      language: "en"
    });
    assert.match(diag.kind, tc.expectedKind, tc.name);
    if (tc.expectedId) assert.equal(diag.compilerId, tc.expectedId, tc.name);
    assert.ok(Number.isInteger(diag.learnerLine) && diag.learnerLine >= 1, `${tc.name} learnerLine`);
    assert.ok(Number.isInteger(diag.learnerColumn) && diag.learnerColumn >= 1, `${tc.name} learnerColumn`);
    assert.ok(diag.offendingSnippet && diag.offendingSnippet.length > 0, `${tc.name} offendingSnippet`);
    assert.equal(diag.pinpointLabel.length, 2, `${tc.name} pinpointLabel`);
    assert.equal(diag.summary.length, 2, `${tc.name} summary`);
    assert.ok(diag.summary[0].length > 10 && diag.summary[1].length > 10, `${tc.name} summary non-empty`);
    assert.match(diag.summary[1], tc.expectedTextEn, `${tc.name} summary[1]`);
    assert.equal(diag.options.length, 3, `${tc.name} 3 options`);
    assert.equal(new Set(diag.options.map(o => o.en)).size, 3, `${tc.name} distinct en options`);
    assert.equal(new Set(diag.options.map(o => o.ar)).size, 3, `${tc.name} distinct ar options`);
    assert.ok(Array.isArray(diag.anchors) && diag.anchors.length > 0, `${tc.name} anchors`);
    assert.equal(diag.summary[0].includes(tc.step.example), false, `${tc.name} must not leak example in AR`);
    assert.equal(diag.summary[1].includes(tc.step.example), false, `${tc.name} must not leak example in EN`);
  }
});

test("diagnoseCsharpAttempt pinpoints logic/output mismatches and preserves output-line contract", () => {
  const { lab: ticketLab, step: totalStep } = findLabStep("ticket-receipt", "total");
  const { step: receiptStep } = findLabStep("ticket-receipt", "receipt");
  const { lab: passLab, step: condStep } = findLabStep("passing-score", "condition");
  const { step: printStep } = findLabStep("passing-score", "print");
  const { lab: avgLab, step: avgStep } = findLabStep("cs-fractional-average", "apply");

  const logicCases = [
    {
      name: "Wrong operator (+ instead of *)",
      lab: ticketLab, step: totalStep, snippets: {},
      userCode: "int total = quantity + 35;",
      attempt: {
        error: ["أول اختلاف في سطر الناتج رقم 1", "The first difference is on output line 1."],
        result: { text: "38" },
        expected: { text: "105" },
        evidence: { caseNumber: 1, input: "3" }
      },
      matchEn: /\+|\*|operator|multiply/i
    },
    {
      name: "Hardcoded literal failing case 2",
      lab: ticketLab, step: totalStep, snippets: {},
      userCode: "int total = 105;",
      attempt: {
        error: ["أول اختلاف في سطر الناتج رقم 1", "The first difference is on output line 1."],
        result: { text: "105" },
        expected: { text: "175" },
        evidence: { caseNumber: 2, input: "5" }
      },
      matchEn: /fixed|constant|hardcod|input|quantity/i
    },
    {
      name: "Missing $ on interpolated string",
      lab: ticketLab, step: receiptStep, snippets: { total: "int total = quantity * 35;" },
      userCode: 'Console.WriteLine("Total: {total}");',
      attempt: {
        error: ["أول اختلاف في سطر الناتج رقم 1", "The first difference is on output line 1."],
        result: { text: "Total: {total}" },
        expected: { text: "Total: 105" },
        evidence: { caseNumber: 1, input: "3" }
      },
      matchEn: /\$|interpolat/i
    },
    {
      name: "Boundary > instead of >= at 60",
      lab: passLab, step: condStep, snippets: {},
      userCode: "bool passed = score > 60;",
      attempt: {
        error: ["أول اختلاف في سطر الناتج رقم 1", "The first difference is on output line 1."],
        result: { text: "False" },
        expected: { text: "True" },
        evidence: { caseNumber: 1, input: "60" }
      },
      matchEn: />=|boundary|60|equal/i
    },
    {
      name: "Swapped if/else branches",
      lab: passLab, step: printStep, snippets: { condition: "bool passed = score >= 60;" },
      userCode: 'if (passed) Console.WriteLine("Try again");\nelse Console.WriteLine("Pass");',
      attempt: {
        error: ["أول اختلاف في سطر الناتج رقم 1", "The first difference is on output line 1."],
        result: { text: "Try again" },
        expected: { text: "Pass" },
        evidence: { caseNumber: 1, input: "60" }
      },
      matchEn: /swap|branch|order|inverted|opposite/i
    },
    {
      name: "Integer division instead of floating-point division",
      lab: avgLab, step: avgStep, snippets: {},
      userCode: "Console.WriteLine((a + b) / 2);",
      attempt: {
        error: ["أول اختلاف في سطر الناتج رقم 1", "The first difference is on output line 1."],
        result: { text: "3" },
        expected: { text: "3.5" },
        evidence: { caseNumber: 1, input: "3\n4" }
      },
      matchEn: /integer|decimal|2\.0|fraction|truncat/i
    }
  ];

  for (const tc of logicCases) {
    const diag = diagnoseCsharpAttempt({
      lab: tc.lab,
      step: tc.step,
      userCode: tc.userCode,
      snippets: tc.snippets,
      attempt: tc.attempt,
      language: "en"
    });
    assert.equal(diag.kind, "output", tc.name);
    assert.ok(diag.learnerLine >= 1, `${tc.name} learnerLine`);
    assert.ok(diag.offendingSnippet.length > 0, `${tc.name} offendingSnippet`);
    assert.match(diag.summary[0], /أول اختلاف في سطر الناتج/, `${tc.name} AR preserves output-line text`);
    assert.match(diag.summary[1], /output line/i, `${tc.name} EN preserves output-line text`);
    assert.match(diag.summary[1], tc.matchEn, `${tc.name} EN pinpoints cause`);
    assert.equal(diag.options.length, 3, `${tc.name} 3 options`);
    assert.equal(new Set(diag.options.map(o => o.en)).size, 3, `${tc.name} distinct en options`);
    assert.ok(Array.isArray(diag.anchors) && diag.anchors.length > 0, `${tc.name} anchors`);
    assert.equal(diag.summary[0].includes(tc.step.example), false, `${tc.name} must not leak example in AR`);
    assert.equal(diag.summary[1].includes(tc.step.example), false, `${tc.name} must not leak example in EN`);
  }
});

test("buildCsharpHintOptions produces distinct, non-spoiling stage 1 and stage 2 hints across all 149 C# steps and choice steps", () => {
  let csharpStepCount = 0;
  let choiceStepCount = 0;

  for (const lab of practiceLabs.filter(l => l.track === "csharp" || l.track === "combined")) {
    for (const step of lab.steps) {
      if (step.kind === "csharp") {
        csharpStepCount++;
        const s1 = normalizeHintOptions(buildCsharpHintOptions({
          lab, step, userCode: step.starter || "", snippets: {}, attempt: null, stage: 1
        }));
        const s2 = normalizeHintOptions(buildCsharpHintOptions({
          lab, step, userCode: step.starter || "", snippets: {}, attempt: null, stage: 2
        }));
        assert.ok(s1.fallbackAr && s1.fallbackEn, `${lab.id}/${step.id} stage 1 fallback`);
        assert.ok(s2.fallbackAr && s2.fallbackEn, `${lab.id}/${step.id} stage 2 fallback`);
        assert.notEqual(s1.fallbackEn, s2.fallbackEn, `${lab.id}/${step.id} stage 1 vs 2 fallback EN distinct`);
        assert.equal(s1.options.length, 3, `${lab.id}/${step.id} stage 1 3 options`);
        assert.equal(s2.options.length, 3, `${lab.id}/${step.id} stage 2 3 options`);
        assert.equal(new Set(s1.options.map(s1.textOf)).size, 3, `${lab.id}/${step.id} stage 1 distinct`);
        assert.equal(new Set(s2.options.map(s2.textOf)).size, 3, `${lab.id}/${step.id} stage 2 distinct`);
        if (step.example && step.example.length > 18) {
          assert.equal(s1.fallbackEn.includes(step.example), false, `${lab.id}/${step.id} stage 1 no verbatim leak`);
          assert.equal(s2.fallbackEn.includes(step.example), false, `${lab.id}/${step.id} stage 2 no verbatim leak`);
        }
      } else if (step.kind === "choice") {
        choiceStepCount++;
        const s1 = normalizeHintOptions(buildCsharpHintOptions({
          lab, step, userCode: "", snippets: {}, attempt: null, stage: 1
        }));
        const s2 = normalizeHintOptions(buildCsharpHintOptions({
          lab, step, userCode: "", snippets: {}, attempt: null, stage: 2
        }));
        assert.ok(s1.fallbackAr && s1.fallbackEn, `${lab.id}/${step.id} choice stage 1`);
        assert.ok(s2.fallbackAr && s2.fallbackEn, `${lab.id}/${step.id} choice stage 2`);
        assert.equal(s1.options.length, 3, `${lab.id}/${step.id} choice stage 1 3 options`);
        assert.equal(s2.options.length, 3, `${lab.id}/${step.id} choice stage 2 3 options`);
      }
    }
  }
  assert.equal(csharpStepCount, 149, "Expected all 149 C# practice steps across csharp + combined");
  assert.ok(choiceStepCount > 0, "Expected choice steps inside csharp + combined labs");

  // Error-aware hint check on ticket-receipt/total
  const { lab, step } = findLabStep("ticket-receipt", "total");
  const attempt = {
    error: ["err", "err"],
    result: { text: "38" },
    expected: { text: "105" },
    evidence: { caseNumber: 1, input: "3" }
  };
  const errS1 = normalizeHintOptions(buildCsharpHintOptions({
    lab, step, userCode: "int total = quantity + 35;", snippets: {}, attempt, stage: 1
  }));
  const errS2 = normalizeHintOptions(buildCsharpHintOptions({
    lab, step, userCode: "int total = quantity + 35;", snippets: {}, attempt, stage: 2
  }));
  assert.notEqual(errS1.fallbackEn, errS2.fallbackEn);
  assert.ok(errS2.fallbackEn.includes("+") || errS2.fallbackEn.includes("*") || /line 1|operator|multiply/i.test(errS2.fallbackEn));
});

test("usableCsharpNarration validates grounded prose and rejects invalid or leaking responses", () => {
  const ctxAr = {
    language: "ar",
    anchors: ["quantity", "total"],
    example: "int total = quantity * 35;",
    prior: ["تلميح قديم"]
  };
  const ctxEn = {
    language: "en",
    anchors: ["quantity", "total"],
    example: "int total = quantity * 35;",
    prior: ["Old hint"]
  };

  assert.equal(
    usableCsharpNarration("الخطأ في السطر الأول لأنك جمعت quantity مع 35 بدل الضرب لحساب total.", ctxAr),
    true
  );
  assert.equal(
    usableCsharpNarration("Line 1 adds quantity instead of multiplying to calculate total.", ctxEn),
    true
  );

  // Reject empty, too short, wrong language, HTML/URL/fence, duplicate prior, solution leak
  assert.equal(usableCsharpNarration("", ctxEn), false);
  assert.equal(usableCsharpNarration("Fix total.", ctxEn), false);
  assert.equal(usableCsharpNarration("Line 1 uses quantity to compute total.", ctxAr), false);
  assert.equal(usableCsharpNarration("السطر الأول يستخدم quantity لحساب total.", ctxEn), false);
  assert.equal(usableCsharpNarration("Use ```csharp\nint x = 1;\n``` for quantity and total.", ctxEn), false);
  assert.equal(usableCsharpNarration("Check <b>quantity</b> to fix total in this expression.", ctxEn), false);
  assert.equal(usableCsharpNarration("Read https://learn.microsoft.com about quantity and total.", ctxEn), false);
  assert.equal(usableCsharpNarration("You should write int total = quantity * 35; in line 1.", ctxEn), false);
  assert.equal(usableCsharpNarration("Old hint", { ...ctxEn, prior: ["Old hint"] }), false);
  assert.equal(usableCsharpNarration("Line 1 has an unrelated comment about weather and clouds.", ctxEn), false);
});

test("practiceGuidance preserves detailHint on C# steps and runnerFeedback preserves timeout keywords", () => {
  const { lab, step } = findLabStep("cs-fractional-average", "apply");
  const [, detail] = practiceGuidance(lab, step);
  assert.ok(detail[0].includes(step.detailHint[0]) && detail[1].includes(step.detailHint[1]));

  const timeoutFeedback = runnerFeedback("csharp", "أُوقف البرنامج بعد تجاوز مهلة التنفيذ. تأكد أن الكود لا يدخل في حلقة لانهائية، ثم أعد المحاولة.");
  assert.match(timeoutFeedback[0], /مهلة/);
  assert.match(timeoutFeedback[1], /time limit/i);
});

test("Gate 2 regressions: runtime exception payload, CS1003 missing semicolon, partial multi-line output, empty/non-output attempts, lambda arrow, stage-2 distinctness, and narration checks", async () => {
  const { lab: ticketLab, step: totalStep } = findLabStep("ticket-receipt", "total");
  const { lab: avgLab, step: avgStep } = findLabStep("cs-fractional-average", "apply");
  const { lab: walletLab, step: spendStep } = findLabStep("wallet-object", "spend");
  const { lab: whereLab, step: whereStep } = findLabStep("cs-where-positive", "apply");

  // 1. Real CompilerBridge.Run runtime exception payload via checkPracticeStep -> diagnoseCsharpAttempt
  {
    const userCode = "Console.WriteLine((a + b) / 0);";
    const res = await checkPracticeStep(avgLab, avgStep, userCode, {}, {
      csharp: async () => ({
        ok: false,
        kind: "runtime",
        message: "Attempted to divide by zero.",
        exceptionType: "DivideByZeroException"
      })
    });
    assert.match(res.diagnostic || "", /DivideByZeroException/);
    const diag = diagnoseCsharpAttempt({
      lab: avgLab,
      step: avgStep,
      userCode,
      snippets: {},
      attempt: res,
      language: "en"
    });
    assert.equal(diag.kind, "runtime");
    assert.match(diag.summary[1], /DivideByZeroException|divide|zero/i);
  }

  // 2. Roslyn CS1003 ("Syntax error, ',' expected") on missing semicolon -> delimiter on line 1
  {
    const userCode = "int total = quantity * 35";
    const diag = diagnoseCsharpAttempt({
      lab: ticketLab,
      step: totalStep,
      userCode,
      snippets: {},
      attempt: {
        error: ["err", "err"],
        diagnostic: "CS1003 · Line 2 · Syntax error, ',' expected",
        diagnostics: [{ id: "CS1003", severity: "Error", message: "Syntax error, ',' expected", line: 2, templateLine: 2, learnerLine: 1, learnerColumn: 26 }]
      },
      language: "en"
    });
    assert.equal(diag.kind, "delimiter");
    assert.equal(diag.learnerLine, 1);
    assert.match(diag.summary[1], /semicolon|;/i);
  }

  // 3. Partial multi-line output must NOT be misdiagnosed as whitespace/trim
  {
    const userCode = "if (amount <= 0 || amount > Balance) return false;\nBalance -= amount;\nreturn true;";
    const diag = diagnoseCsharpAttempt({
      lab: walletLab,
      step: spendStep,
      userCode,
      snippets: {},
      attempt: {
        error: ["أول اختلاف في سطر الناتج رقم 2", "The first difference is on output line 2."],
        result: { text: "True" },
        expected: { text: "True\n70" },
        evidence: { caseNumber: 1, input: "30" }
      },
      language: "en"
    });
    assert.equal(diag.kind, "output");
    assert.doesNotMatch(diag.summary[1], /trim|whitespace|leading or trailing spaces/i);
    assert.doesNotMatch(diag.summary[0], /مسافات/);
  }

  // 4. Empty-code / non-output attempt returns null (not misdiagnosed as whitespace/trim)
  {
    assert.equal(diagnoseCsharpAttempt({
      lab: ticketLab,
      step: totalStep,
      userCode: "",
      snippets: {},
      attempt: { error: ["اكتب كود الخطوة المطلوبة", "Enter the code for this step in the editor."] },
      language: "en"
    }), null);
    assert.equal(diagnoseCsharpAttempt({
      lab: ticketLab,
      step: totalStep,
      userCode: "   ",
      snippets: {},
      attempt: { error: ["اكتب كود الخطوة المطلوبة", "Enter the code for this step in the editor."] },
      language: "en"
    }), null);
  }

  // 5. Lambda arrow => must NOT be misclassified as boundary >
  {
    const userCode = "Console.WriteLine(string.Join(\",\", values.Where(value => value < 0)));";
    const diag = diagnoseCsharpAttempt({
      lab: whereLab,
      step: whereStep,
      userCode,
      snippets: {},
      attempt: {
        error: ["أول اختلاف في سطر الناتج رقم 1", "The first difference is on output line 1."],
        result: { text: "-2" },
        expected: { text: "1,3" },
        evidence: { caseNumber: 1, input: "1 -2 3" }
      },
      language: "en"
    });
    assert.equal(diag.kind, "output");
    assert.doesNotMatch(diag.summary[1], /boundary|>=|excluded|inclusive/i);
  }

  // 6. buildCsharpHintOptions stage 2 on ticket-receipt/total with error attempt -> all 3 options distinct
  {
    const errAttempt = {
      error: ["أول اختلاف في سطر الناتج رقم 1", "The first difference is on output line 1."],
      result: { text: "38" },
      expected: { text: "105" },
      evidence: { caseNumber: 1, input: "3" }
    };
    const s2 = buildCsharpHintOptions({
      lab: ticketLab,
      step: totalStep,
      userCode: "int total = quantity + 35;",
      snippets: {},
      attempt: errAttempt,
      stage: 2
    });
    assert.equal(s2.options.length, 3);
    assert.equal(new Set(s2.options.map(o => o.en)).size, 3);
    assert.equal(new Set(s2.options.map(o => o.ar)).size, 3);
  }

  // 7. usableCsharpNarration regressions (mixed Arabic + digits/ASCII, whitespace-tweaked leak, English-only in AR)
  {
    const ctxAr = {
      language: "ar",
      anchors: ["quantity", "total", "Trim", "ToLowerInvariant", "Console.WriteLine"],
      example: "int total = quantity * 35;",
      prior: []
    };
    assert.equal(
      usableCsharpNarration("في السطر 1 استعملت + بدل * مع quantity و 35 داخل total.", ctxAr),
      true
    );
    assert.equal(
      usableCsharpNarration("استخدم Console.WriteLine مع Trim و ToLowerInvariant على المتغير في السطر.", ctxAr),
      true
    );
    assert.equal(
      usableCsharpNarration("In line 1 you used + instead of * with quantity and total.", ctxAr),
      false
    );
    assert.equal(
      usableCsharpNarration("Write int total  =  quantity * 35; to solve this task for quantity.", {
        language: "en",
        anchors: ["quantity", "total"],
        example: "int total = quantity * 35;",
        prior: []
      }),
      false
    );
  }
});
