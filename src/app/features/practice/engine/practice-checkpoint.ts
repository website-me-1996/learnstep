import { parser as javascriptParser } from "@lezer/javascript";
import { practiceInputLimit } from "../practice-check";
import { checkWebSnippet } from "../practice-web-check";
import type { Checkpoint, Output, Step } from "../lab-model";
import type { Lab } from "./practice-catalog";

export const codeKinds = new Set<string>(["html", "css", "js", "angular", "sql", "csharp"]);

function isValidJsSyntax(source: string): boolean {
  if (typeof source !== "string" || !source.trim()) return false;
  try {
    const tree = javascriptParser.parse(source);
    let hasError = false;
    tree.iterate({
      enter(node) {
        if (node.type.isError) {
          hasError = true;
          return false;
        }
        return undefined;
      }
    });
    return !hasError;
  } catch {
    return false;
  }
}

function restoreResult(candidate: unknown): Output | null {
  if (!candidate || typeof candidate !== "object") return null;
  const record = candidate as Record<string, unknown>;
  if (typeof record["text"] === "string") {
    return { text: record["text"].slice(0, 4000) } as unknown as Output;
  }
  if (!Array.isArray(record["columns"]) || !Array.isArray(record["rows"])) return null;
  const columns = record["columns"].slice(0, 12).map(column => String(column).slice(0, 80));
  const rows = record["rows"]
    .slice(0, 80)
    .filter(Array.isArray)
    .map(row =>
      row.slice(0, columns.length).map(value => {
        if (value === null || typeof value === "number") return value;
        return typeof value === "string" ? value.slice(0, 240) : "";
      })
    );
  const rawParams = record["params"];
  const params =
    rawParams && typeof rawParams === "object"
      ? Object.fromEntries(
          Object.entries(rawParams as Record<string, unknown>)
            .slice(0, 8)
            .map(([k, v]) => [String(k).slice(0, 40), String(v).slice(0, 240)])
        )
      : undefined;
  return (params ? { columns, rows, params } : { columns, rows }) as Output;
}

export function restoreCheckpoint(lab: Lab, saved: unknown): Checkpoint {
  const savedRecord = (saved && typeof saved === "object" ? saved : null) as Record<string, unknown> | null;
  const savedAnswers = Array.isArray(savedRecord?.["answers"]) ? (savedRecord["answers"] as unknown[]) : [];
  const answers: Checkpoint["answers"] = [];
  for (const step of lab.steps) {
    const item = savedAnswers[answers.length] as Record<string, unknown> | undefined;
    const hasCode = codeKinds.has(step.kind);
    if (
      item?.["id"] !== step.id ||
      (hasCode &&
        (typeof item?.["code"] !== "string" || !item["code"] || item["code"].length > practiceInputLimit))
    ) {
      break;
    }
    let code: string | null = hasCode ? (item["code"] as string) : null;
    if (hasCode && (lab.web || step.kind === "angular")) {
      const checked = checkWebSnippet(step, item["code"] as string);
      code =
        checked.code ||
        (step.kind === "js" && isValidJsSyntax(item["code"] as string)
          ? (item["code"] as string).trim()
          : null);
    }
    if (hasCode && !code) break;
    answers.push({
      id: step.id,
      code,
      result: restoreResult(item["result"]) ?? undefined
    });
  }
  const rawCursor = savedRecord?.["cursor"];
  const cursor =
    typeof rawCursor === "number" && Number.isInteger(rawCursor)
      ? Math.min(Math.max(rawCursor, 0), answers.length)
      : answers.length;
  const pending: Step | undefined = lab.steps[answers.length];
  const rawDraft = savedRecord?.["draft"] as Record<string, unknown> | undefined;
  const draft =
    pending && rawDraft?.["id"] === pending.id && typeof rawDraft["value"] === "string"
      ? { id: pending.id, value: rawDraft["value"].slice(0, practiceInputLimit) }
      : null;
  return { answers, cursor, draft };
}
