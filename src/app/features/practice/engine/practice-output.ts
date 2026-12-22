import { makeBuildPage } from "../../lessons/web/engine/guided-web-engine";
import { expandPracticeTemplate } from "../practice-check";
import type { Lab } from "./practice-catalog";
import type { Pair, Step } from "../lab-model";

function practiceWebFiles(
  lab: Lab,
  snippets: Record<string, string>,
  language = "ar"
): { html: string; css: string; js: string } {
  const rules = new Map<string, string[]>();
  for (const step of lab.steps) {
    if (step.kind !== "css" || !snippets[step.id]) continue;
    const selector = step.selector ?? "";
    const existing = rules.get(selector);
    if (existing) existing.push(snippets[step.id]);
    else rules.set(selector, [snippets[step.id]]);
  }
  const css = Array.from(rules, ([selector, lines]) => `${selector} { ${lines.join(" ")} }`);
  const web = (lab.web ?? {}) as { html?: string; css?: string; js?: string; labels?: Record<string, [string, string]> };
  const labels = Object.fromEntries(
    Object.entries(web.labels ?? {}).map(([key, value]) => [key, value[language === "en" ? 1 : 0]])
  );
  return {
    html: expandPracticeTemplate(web.html ?? "", { ...snippets, ...labels }),
    css: [web.css ?? "", ...css].filter(Boolean).join("\n"),
    js: expandPracticeTemplate(web.js ?? "", snippets)
  };
}

export const practicePreviewMessage = "learnstep-practice-preview";

function uiText(ar: string, en: string): string {
  return document.documentElement.lang === "en" ? en : ar;
}

export function practiceTable(
  columns: readonly string[],
  rows: readonly (readonly (string | number | null)[])[],
  name?: string
): HTMLDivElement {
  const scroll = document.createElement("div");
  scroll.className = "practice-table-scroll";
  scroll.tabIndex = 0;
  const table = document.createElement("table");
  table.className = "practice-table";
  table.dir = "ltr";
  if (name) table.createCaption().textContent = name;
  const header = table.createTHead().insertRow();
  for (const column of columns) {
    const cell = document.createElement("th");
    cell.scope = "col";
    cell.textContent = column;
    header.append(cell);
  }
  const body = table.createTBody();
  for (const row of rows) {
    const tr = body.insertRow();
    for (const value of row) {
      const cell = tr.insertCell();
      cell.dir = "auto";
      cell.textContent = value === null ? "NULL" : String(value);
      if (value === null) cell.className = "practice-null";
    }
  }
  scroll.append(table);
  return scroll;
}

export function practiceSketch(labels: readonly Pair[]): HTMLOListElement {
  const list = document.createElement("ol");
  list.className = "practice-sketch";
  for (const label of labels) {
    const item = document.createElement("li");
    item.textContent = uiText(...label);
    list.append(item);
  }
  return list;
}

export function practiceConsole(text: string): HTMLPreElement {
  const pre = document.createElement("pre");
  pre.className = "practice-code practice-console";
  pre.dir = "ltr";
  pre.textContent = text || uiText("الناتج فاضي", "Empty output");
  return pre;
}

function watchPreviewErrors(channel: string, id: number): void {
  function send(error: unknown): void {
    parent.postMessage({ channel, id, error: String(error || "JavaScript error").slice(0, 500) }, "*");
  }
  addEventListener("error", event => send(event.message));
  addEventListener("unhandledrejection", event => send((event.reason as { message?: unknown } | undefined)?.message || event.reason));
}

function observePreview(
  channel: string,
  id: number,
  measure: { selector: string; property: string } | null,
  clickTarget: string | null,
  expectText: boolean,
  checkClick: () => boolean
): void {
  function report(interacted = false): void {
    const target = measure && document.querySelector(measure.selector);
    const value = target ? getComputedStyle(target).getPropertyValue(measure.property) : "";
    const body = document.body.getBoundingClientRect();
    parent.postMessage({ channel, id, value, interacted, height: body.height + body.top * 2 }, "*");
  }
  if (clickTarget) {
    document.querySelector(clickTarget)?.addEventListener("click", event => {
      if (!event.isTrusted) return;
      setTimeout(() => {
        if (checkClick()) report(true);
        else parent.postMessage({ channel, id, interactionFailed: true }, "*");
      }, 0);
    });
  }
  const observer = new ResizeObserver(() => report());
  observer.observe(document.body);
  report();
  setTimeout(() => {
    const text = expectText ? document.getElementById("result")?.textContent : null;
    parent.postMessage({ channel, id, ready: true, text }, "*");
  }, 0);
}

export function practiceFrameSource(
  lab: Lab,
  step: Step | null | undefined,
  snippets: Record<string, string>,
  id: number
): string {
  const lang = uiText("ar", "en");
  const files = practiceWebFiles(lab, snippets, lang);
  const measureProp = (step?.measure as { property?: string } | undefined)?.property;
  const measure = measureProp ? { selector: step?.selector ?? "", property: measureProp } : null;
  const click = step?.kind === "interact" ? lab.web?.interaction ?? null : null;
  const args = [
    practicePreviewMessage,
    id,
    measure,
    click?.selector || null,
    step?.previewExpected !== undefined
  ].map(value => JSON.stringify(value));
  const previewScript = `(${observePreview.toString()})(${args.join(", ")}, () => (${click?.check || "false"}));`;
  const previewSetup = `(${watchPreviewErrors.toString()})(${JSON.stringify(practicePreviewMessage)}, ${id});`;
  return makeBuildPage(files, { lang, title: uiText(...lab.title), previewScript, previewSetup });
}
