import { makeBuildPage } from "./guided-web-engine.js";
import { practiceWebFiles } from "./practice-check.js";
import { uiText } from "./site-preferences.js";

export const practicePreviewMessage = "learnstep-practice-preview";

export function practiceTable(columns, rows, name) {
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
      cell.textContent = value === null ? "NULL" : value;
      if (value === null) cell.className = "practice-null";
    }
  }
  scroll.append(table);
  return scroll;
}

export function practiceSketch(labels) {
  const list = document.createElement("ol");
  list.className = "practice-sketch";
  for (const label of labels) {
    const item = document.createElement("li");
    item.textContent = uiText(...label);
    list.append(item);
  }
  return list;
}

export function practiceConsole(text) {
  const pre = document.createElement("pre");
  pre.className = "practice-code practice-console";
  pre.dir = "ltr";
  pre.textContent = text || uiText("الناتج فاضي", "Empty output");
  return pre;
}

function watchPreviewErrors(channel, id) {
  function send(error) {
    parent.postMessage({ channel, id, error: String(error || "JavaScript error").slice(0, 500) }, "*");
  }
  addEventListener("error", event => send(event.message));
  addEventListener("unhandledrejection", event => send(event.reason?.message || event.reason));
}

function observePreview(channel, id, measure, clickTarget, expectText, checkClick) {
  function report(interacted = false) {
    const target = measure && document.querySelector(measure.selector);
    const value = target ? getComputedStyle(target).getPropertyValue(measure.property) : "";
    const body = document.body.getBoundingClientRect();
    parent.postMessage({ channel, id, value, interacted, height: body.height + body.top * 2 }, "*");
  }
  if (clickTarget) document.querySelector(clickTarget)?.addEventListener("click", event => {
    if (!event.isTrusted) return;
    setTimeout(() => {
      if (checkClick()) report(true);
      else parent.postMessage({ channel, id, interactionFailed: true }, "*");
    }, 0);
  });
  const observer = new ResizeObserver(() => report());
  observer.observe(document.body);
  report();
  setTimeout(() => {
    const text = expectText ? document.getElementById("result")?.textContent : null;
    parent.postMessage({ channel, id, ready: true, text }, "*");
  }, 0);
}

export function practiceFrameSource(lab, step, snippets, id) {
  const lang = uiText("ar", "en");
  const files = practiceWebFiles(lab, snippets, lang);
  const measure = step?.measure ? { selector: step.selector, property: step.measure.property } : null;
  const click = step?.kind === "interact" ? lab.web.interaction : null;
  const args = [practicePreviewMessage, id, measure, click?.selector || null, step?.previewExpected !== undefined].map(value => JSON.stringify(value));
  const previewScript = "(" + observePreview.toString() + ")(" + args.join(", ") + ", () => (" + (click?.check || "false") + "));";
  const previewSetup = "(" + watchPreviewErrors.toString() + ")(" + JSON.stringify(practicePreviewMessage) + ", " + id + ");";
  return makeBuildPage(files, { lang, title: uiText(...lab.title), previewScript, previewSetup });
}
