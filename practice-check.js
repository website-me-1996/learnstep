import { checkWebSnippet } from "./practice-web-check.js";
import { runnerFeedback, sqlMismatch, consoleMismatch } from "./practice-feedback.js";

export { checkWebSnippet };

export const practiceInputLimit = 1600;

const onlyStep = ["اكتب كود الخطوة المطلوبة في المحرّر.", "Enter the code for this step in the editor."];

const findStep = (lab, id) => lab.steps.find(step => step.id === id);

export function expandPracticeTemplate(template, snippets) {
  return template.replace(/\{\{([a-z0-9-]+)\}\}/g, (_, key) => snippets[key] ?? "");
}

export function practiceStarter(step, snippets) {
  if (step.starterFrom && snippets[step.starterFrom]) return snippets[step.starterFrom].trimEnd().replace(/;\s*$/, "") + "\n";
  return step.starter || "";
}

export function practiceWebFiles(lab, snippets, language = "ar") {
  const rules = new Map();
  for (const step of lab.steps) {
    if (step.kind !== "css" || !snippets[step.id]) continue;
    if (!rules.has(step.selector)) rules.set(step.selector, []);
    rules.get(step.selector).push(snippets[step.id]);
  }
  const css = Array.from(rules, ([selector, lines]) => selector + " { " + lines.join(" ") + " }");
  const labels = Object.fromEntries(Object.entries(lab.web.labels || {}).map(([key, value]) => [key, value[language === "en" ? 1 : 0]]));
  return {
    html: expandPracticeTemplate(lab.web.html, { ...snippets, ...labels }),
    css: [lab.web.css, ...css].filter(Boolean).join("\n"),
    js: expandPracticeTemplate(lab.web.js || "", snippets)
  };
}

function sameRows(actual, expected, ordered) {
  if (actual.length !== expected.length) return false;
  const matches = (row, wanted) => row.length === wanted.length && row.every((value, index) => {
    const target = wanted[index];
    return value === target || (typeof value === "number" && typeof target === "number" &&
      Number.isFinite(value) && Number.isFinite(target) &&
      (!Number.isInteger(value) || !Number.isInteger(target)) &&
      Math.abs(value - target) <= 8 * Number.EPSILON * Math.max(1, Math.abs(value), Math.abs(target)));
  });
  if (ordered) return actual.every((row, index) => matches(row, expected[index]));
  const unmatched = [...expected];
  return actual.every(row => {
    const index = unmatched.findIndex(wanted => matches(row, wanted));
    if (index < 0) return false;
    unmatched.splice(index, 1);
    return true;
  });
}

function sqlRequest(lab, step, snippets, query, test) {
  return {
    fixture: lab.fixture,
    previous: (step.depends || []).map(id => snippets[id]),
    query, params: test.params, setup: test.setup, verify: step.verify
  };
}

async function evaluateSql(lab, step, code, snippets, runners, signal) {
  const cases = step.cases || [{ rows: step.rows }];
  if (!Array.isArray(cases) || !cases.length || cases.some(test => !Array.isArray(test?.rows))) {
    return { error: ["تعذّر التحقق: لا توجد حالات اختبار صالحة لهذه الخطوة.", "Cannot verify: this step has no valid test cases."] };
  }
  let result;
  for (const [index, test] of cases.entries()) {
    signal?.throwIfAborted();
    const evidence = { caseNumber: index + 1, params: test.params };
    let actual;
    try {
      actual = await runners.sql(sqlRequest(lab, step, snippets, code, test));
    } catch (error) {
      signal?.throwIfAborted();
      const diagnostic = String(error.message || error).slice(0, 800);
      return { error: runnerFeedback("sql", diagnostic), diagnostic, evidence };
    }
    if (index === 0) result = actual;
    const columnsMatch = !test.columns || sameRows(
      [actual.columns.map(column => column.trim().toLowerCase())],
      [test.columns.map(column => column.trim().toLowerCase())], true
    );
    if (!columnsMatch || !sameRows(actual.rows, test.rows, step.ordered)) {
      const expected = { columns: test.columns || actual.columns, rows: test.rows };
      return { error: sqlMismatch(actual, test, step.ordered), result: actual, expected, evidence };
    }
  }
  return { code, result };
}

function readConsoleOutput(output) {
  return (output || "").replace(/\r\n/g, "\n").replace(/\n$/, "");
}

const comparableConsole = output => output.split("\n").map(line => line.trimEnd()).join("\n").trimEnd();

function lastNonEmptyLineIndex(lines) {
  for (let i = lines.length - 1; i >= 0; i--) {
    if (lines[i].trim().length > 0) return i + 1;
  }
  return lines.length || 1;
}

function mapCsharpDiagnostic(item, { codeLines, editStartLine, editStartColumnOffset, editEndLine, editLineCount, source }) {
  const rawLine = Number(item.line);
  const rawColumn = Number(item.column);
  if (!Number.isFinite(rawLine) || rawLine < 1) {
    return { ...item, templateLine: item.line ?? null, learnerLine: 1, learnerColumn: 1 };
  }
  let learnerLine;
  let learnerColumn = Number.isFinite(rawColumn) && rawColumn >= 1 ? rawColumn : 1;
  let fromTemplateContext = false;

  if (rawLine >= editStartLine && rawLine <= editEndLine) {
    learnerLine = rawLine - editStartLine + 1;
    learnerColumn = rawLine === editStartLine ? Math.max(1, learnerColumn - editStartColumnOffset) : learnerColumn;
  } else if (rawLine > editEndLine) {
    const id = String(item.id || "");
    if (id === "CS1002" || id === "CS1003" || id === "CS1513" || id === "CS1026" || id === "CS1010") {
      learnerLine = lastNonEmptyLineIndex(codeLines);
      learnerColumn = Math.max(1, codeLines[learnerLine - 1].length + 1);
    } else if (id === "CS1022" || id === "CS8803") {
      const braceLine = codeLines.findLastIndex(l => l.includes("}"));
      learnerLine = braceLine >= 0 ? braceLine + 1 : lastNonEmptyLineIndex(codeLines);
      learnerColumn = braceLine >= 0 ? codeLines[braceLine].lastIndexOf("}") + 1 : 1;
    } else if (id === "CS0103") {
      const missingName = /'([^']+)'/.exec(item.message || "")?.[1] || "";
      const sourceLines = source.split("\n");
      const refLine = sourceLines[rawLine - 1] || "";
      if (missingName && refLine.includes(missingName)) {
        fromTemplateContext = true;
        const declIdx = codeLines.findIndex(l => /\b(?:int|string\??|bool|double|var|float|decimal)\s+[A-Za-z_]\w*/.test(l));
        learnerLine = declIdx >= 0 ? declIdx + 1 : 1;
        learnerColumn = 1;
      } else {
        learnerLine = Math.min(Math.max(1, rawLine - editStartLine + 1), editLineCount);
      }
    } else {
      learnerLine = Math.min(Math.max(1, rawLine - editStartLine + 1), editLineCount);
    }
  } else {
    learnerLine = Math.min(Math.max(1, rawLine - editStartLine + 1), editLineCount);
  }

  return {
    ...item,
    templateLine: rawLine,
    learnerLine,
    learnerColumn,
    ...(fromTemplateContext ? { fromTemplateContext: true } : {})
  };
}

async function evaluateCsharp(lab, step, code, snippets, runners, signal) {
  if (!Array.isArray(step.cases) || !step.cases.length || step.cases.some(test => typeof test?.output !== "string")) {
    return { error: ["تعذّر التحقق: لا توجد حالات اختبار صالحة لهذه الخطوة.", "Cannot verify: this step has no valid test cases."] };
  }
  const source = expandPracticeTemplate(step.template, { ...snippets, edit: code });
  const beforeEdit = typeof step.template === "string" && step.template.includes("{{edit}}")
    ? expandPracticeTemplate(step.template.split("{{edit}}")[0], snippets)
    : "";
  const editStartLine = beforeEdit ? beforeEdit.split("\n").length : 1;
  const editStartColumnOffset = beforeEdit ? beforeEdit.split("\n").at(-1).length : 0;
  const codeLines = code.split("\n");
  const editLineCount = codeLines.length;
  const editEndLine = editStartLine + editLineCount - 1;
  const mappingContext = { codeLines, editStartLine, editStartColumnOffset, editEndLine, editLineCount, source };

  const bridge = step.bridge;
  const queryStep = bridge && findStep(lab, bridge.query);
  let result;
  for (const [index, test] of step.cases.entries()) {
    signal?.throwIfAborted();
    let input = test.input || "";
    if (bridge?.direction === "read") {
      const table = await runners.sql(sqlRequest(lab, queryStep, snippets, snippets[bridge.query], test));
      input = table.rows.map(row => row.join("|")).join("\n");
    }
    const program = await runners.csharp(source, input, signal);
    const evidence = { caseNumber: index + 1, input: input.slice(0, 4000) };
    if (!program.ok) {
      const details = (program.diagnostics || []).filter(item => item.severity === "Error" || item.severity === "error");
      const mappedDiagnostics = details.map(item => mapCsharpDiagnostic(item, mappingContext));
      const baseMsg = program.message || (program.diagnostics || []).map(item => item.message).join("\n");
      const runtimeMsg = program.exceptionType && !String(baseMsg || "").includes(program.exceptionType)
        ? program.exceptionType + (baseMsg ? ": " + baseMsg : "")
        : baseMsg;
      const diagnostic = mappedDiagnostics.map(item =>
        (item.id ? item.id + " · " : "") + "Line " + item.learnerLine + (item.learnerColumn ? ":" + item.learnerColumn : "") + " · " + item.message
      ).join("\n") || runtimeMsg;
      return {
        error: runnerFeedback("csharp", diagnostic),
        diagnostic,
        evidence,
        diagnostics: mappedDiagnostics,
        editStartLine,
        editEndLine,
        editStartColumnOffset,
        exceptionType: program.exceptionType || null
      };
    }
    const output = readConsoleOutput(program.output);
    const actual = { text: output.slice(0, 4000) };
    if (index === 0) result = actual;
    const comparable = comparableConsole(output);
    const expected = comparableConsole(test.output);
    // The bridge carries actual string data, including spaces, into SQL.
    if (bridge?.direction === "write" ? output !== test.output : comparable !== expected) {
      const wantedText = bridge?.direction === "write" ? test.output : expected;
      return { error: consoleMismatch(bridge?.direction === "write" ? output : comparable, wantedText),
        result: actual, expected: { text: wantedText }, evidence };
    }
    if (bridge?.direction === "write") {
      signal?.throwIfAborted();
      const testParams = { params: { [bridge.parameter]: output } };
      let table;
      try {
        table = await runners.sql(sqlRequest(lab, queryStep, snippets, snippets[bridge.query], testParams));
      } catch (error) {
        signal?.throwIfAborted();
        const diagnostic = String(error.message || error).slice(0, 800);
        return { error: runnerFeedback("sql", diagnostic), diagnostic, evidence: { ...evidence, params: testParams.params } };
      }
      if (index === 0) result = { ...table, params: testParams.params };
      if (!sameRows(table.rows, test.rows, queryStep.ordered)) {
        return { error: sqlMismatch(table, test, queryStep.ordered), result: table, expected: { columns: table.columns, rows: test.rows }, evidence: { ...evidence, params: testParams.params } };
      }
    }
  }
  return { code, result };
}

export async function checkPracticeStep(lab, step, input, snippets, runners, signal) {
  if (typeof input !== "string" || !input.trim() || input.length > practiceInputLimit) return { error: onlyStep };
  const code = input.trim();
  try {
    if (step.kind === "sql") return await evaluateSql(lab, step, code, snippets, runners, signal);
    if (step.kind === "csharp") return await evaluateCsharp(lab, step, code, snippets, runners, signal);
    return checkWebSnippet(step, code);
  } catch (error) {
    if (signal?.aborted) throw error;
    const diagnostic = String(error.message || error).slice(0, 800);
    return { error: runnerFeedback(step.kind, diagnostic), diagnostic };
  }
}
