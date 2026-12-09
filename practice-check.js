import { checkBuildAnswer } from "./guided-web-engine.js";

export const practiceInputLimit = 1600;

const onlyStep = ["اكتب كود الخطوة المطلوبة في المحرّر.", "Enter the code for this step in the editor."];
const differentResult = ["الناتج ظهر. قارنه بالمطلوب وراجع تلميح الخطوة.", "Your code ran. Compare the result with the goal and check the hint."];
const laterCase = ["الحالة الأولى نجحت. راجع فكرتك على مدخل مختلف.", "The first case passed. Check your reasoning with a different input."];
const runnerError = ["التشغيل توقف. افتح رسالة المشغّل وراجع كود الخطوة.", "Execution stopped. Open the runner message and check the code for this step."];

const findStep = (lab, id) => lab.steps.find(step => step.id === id);

export function expandPracticeTemplate(template, snippets) {
  return template.replace(/\{\{([a-z0-9-]+)\}\}/g, (_, key) => snippets[key] ?? "");
}

export function practiceStarter(step, snippets) {
  if (step.starterFrom && snippets[step.starterFrom]) return snippets[step.starterFrom].trimEnd().replace(/;\s*$/, "") + "\n";
  return step.starter || "";
}

function normalizeJs(code) {
  // Accept spacing and single-quote variants of the one action in this step.
  const tokens = code.trim().replace(/;$/, "").match(/"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|[a-z_$][\w$]*|\d+|[^\s]/gi) || [];
  return JSON.stringify(tokens.map(token => token.startsWith("'") ? '"' + token.slice(1, -1) + '"' : token));
}

export function checkWebSnippet(step, input) {
  if (step.kind === "html" && step.canonical) {
    const parse = source => {
      const template = document.createElement("template");
      template.innerHTML = source;
      const text = document.createTreeWalker(template.content, NodeFilter.SHOW_TEXT);
      const whitespace = [];
      while (text.nextNode()) {
        if (!text.currentNode.data.trim()) whitespace.push(text.currentNode);
        else text.currentNode.data = text.currentNode.data.trim().replace(/\s+/g, " ");
      }
      whitespace.forEach(node => node.remove());
      return template.content;
    };
    if (parse(input).isEqualNode(parse(step.canonical))) return { code: step.canonical };
    return { error: ["راجع الوسوم والخصائص والنص المطلوب في السؤال.", "Check the tags, attributes, and text requested in the task."] };
  }
  if (step.kind === "js" || step.kind === "angular") {
    if (normalizeJs(input) !== normalizeJs(step.canonical)) {
      return { error: ["راجع الجزء المطلوب. جرّب تفتح التلميح.", "Review the requested snippet. Try opening the hint."] };
    }
    return { code: step.canonical };
  }
  return checkBuildAnswer(step, input, []);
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
  const a = actual.map(row => JSON.stringify(row));
  const b = expected.map(row => JSON.stringify(row));
  if (!ordered) { a.sort(); b.sort(); }
  return a.length === b.length && a.every((row, index) => row === b[index]);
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
  let result;
  for (const [index, test] of cases.entries()) {
    signal?.throwIfAborted();
    const actual = await runners.sql(sqlRequest(lab, step, snippets, code, test));
    if (index === 0) result = actual;
    const columnsMatch = !test.columns || sameRows([actual.columns], [test.columns], true);
    if (!columnsMatch || !sameRows(actual.rows, test.rows, step.ordered)) {
      return { error: index ? laterCase : differentResult, result };
    }
  }
  return { code, result };
}

function readConsoleOutput(output) {
  return (output || "").replace(/\r\n/g, "\n").replace(/\n$/, "");
}

async function evaluateCsharp(lab, step, code, snippets, runners, signal) {
  const source = expandPracticeTemplate(step.template, { ...snippets, edit: code });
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
    if (!program.ok) {
      const details = (program.diagnostics || []).filter(item => item.severity === "Error" || item.severity === "error");
      const diagnostic = details.map(item => "Line " + item.line + " · " + item.message).join("\n") ||
        program.message || (program.diagnostics || []).map(item => item.message).join("\n");
      return { error: runnerError, diagnostic, result };
    }
    const output = readConsoleOutput(program.output);
    if (index === 0) result = { text: output.slice(0, 4000) };
    if (output !== test.output) return { error: index ? laterCase : differentResult, result };
    if (bridge?.direction === "write") {
      signal?.throwIfAborted();
      const testParams = { params: { [bridge.parameter]: output } };
      const table = await runners.sql(sqlRequest(lab, queryStep, snippets, snippets[bridge.query], testParams));
      if (index === 0) result = table;
      if (!sameRows(table.rows, test.rows, queryStep.ordered)) return { error: index ? laterCase : differentResult, result };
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
    return { error: runnerError, diagnostic: String(error.message || error).slice(0, 800) };
  }
}
