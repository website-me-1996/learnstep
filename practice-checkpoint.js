import { checkWebSnippet, practiceInputLimit } from "./practice-check.js";
import { isValidJsSyntax } from "./practice-web-check.js";

export const codeKinds = new Set(["html", "css", "js", "angular", "sql", "csharp"]);

function restoreResult(candidate) {
  if (typeof candidate?.text === "string") return { text: candidate.text.slice(0, 4000) };
  if (!Array.isArray(candidate?.columns) || !Array.isArray(candidate?.rows)) return null;
  const columns = candidate.columns.slice(0, 12).map(column => String(column).slice(0, 80));
  const rows = candidate.rows.slice(0, 80).filter(Array.isArray).map(row => row.slice(0, columns.length).map(value => {
    if (value === null || typeof value === "number") return value;
    return typeof value === "string" ? value.slice(0, 240) : "";
  }));
  const params = candidate.params && typeof candidate.params === "object"
    ? Object.fromEntries(Object.entries(candidate.params).slice(0, 8).map(([k, v]) => [String(k).slice(0, 40), String(v).slice(0, 240)]))
    : undefined;
  return params ? { columns, rows, params } : { columns, rows };
}

export function restoreCheckpoint(lab, saved) {
  const answers = [];
  for (const step of lab.steps) {
    const item = saved?.answers?.[answers.length];
    const hasCode = codeKinds.has(step.kind);
    if (item?.id !== step.id || (hasCode && (typeof item.code !== "string" || !item.code || item.code.length > practiceInputLimit))) break;
    let code = hasCode ? item.code : null;
    if (hasCode && (lab.web || step.kind === "angular")) {
      const checked = checkWebSnippet(step, item.code);
      code = checked.code || (step.kind === "js" && isValidJsSyntax(item.code) ? item.code.trim() : null);
    }
    if (hasCode && !code) break;
    answers.push({ id: step.id, code, result: restoreResult(item.result) });
  }
  const cursor = Number.isInteger(saved?.cursor) ? Math.min(Math.max(saved.cursor, 0), answers.length) : answers.length;
  const pending = lab.steps[answers.length];
  const draft = pending && saved?.draft?.id === pending.id && typeof saved.draft.value === "string"
    ? { id: pending.id, value: saved.draft.value.slice(0, practiceInputLimit) }
    : null;
  return { answers, cursor, draft };
}
