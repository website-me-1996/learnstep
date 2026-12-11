import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import test from "node:test";

registerHooks({
  load(url, context, nextLoad) {
    if (url.endsWith(".css")) {
      return { format: "module", shortCircuit: true, source: "export default {};" };
    }
    return nextLoad(url, context);
  }
});

class FakeClassList {
  constructor() { this.classes = new Set(); }
  add(...items) { for (const item of items) if (item) this.classes.add(item); }
  remove(...items) { for (const item of items) this.classes.delete(item); }
  toggle(item, force) {
    if (force === undefined) force = !this.classes.has(item);
    if (force) this.classes.add(item);
    else this.classes.delete(item);
    return force;
  }
  contains(item) { return this.classes.has(item); }
}

class FakeElement extends EventTarget {
  constructor(tag) {
    super();
    this.tagName = String(tag).toLowerCase();
    this.children = [];
    this.attributes = new Map();
    this.dataset = {};
    this.style = {};
    this.classList = new FakeClassList();
    this.hidden = false;
    this.disabled = false;
    this.readOnly = false;
    this.open = false;
    this.value = "";
    this.id = "";
    this.type = "";
    this.href = "";
    this.title = "";
    this.tabIndex = 0;
    this.srcdoc = "";
    this.focused = false;
    this._text = "";
  }
  get className() { return [...this.classList.classes].join(" "); }
  set className(value) { this.classList = new FakeClassList(); this.classList.add(...String(value || "").split(/\s+/)); }
  get textContent() { return this._text + this.children.map(c => typeof c === "string" ? c : c.textContent).join(""); }
  set textContent(value) { this._text = String(value ?? ""); this.children = []; }
  append(...nodes) {
    for (const n of nodes) this.children.push(typeof n === "string" ? new FakeText(n) : n);
  }
  replaceChildren(...nodes) { this._text = ""; this.children = []; this.append(...nodes); }
  focus() { this.focused = true; }
  showModal() {}
  setAttribute(k, v) { this.attributes.set(k, String(v)); }
  getAttribute(k) { return this.attributes.get(k) ?? null; }
  removeAttribute(k) { this.attributes.delete(k); }
  matches(selector) {
    for (const part of selector.split(",").map(s => s.trim())) {
      if (part === this.tagName) return true;
      if (part.startsWith("#") && this.id === part.slice(1)) return true;
      if (part.startsWith(".") && this.classList.contains(part.slice(1))) return true;
      if (part === "[data-practice-compare]" && Object.hasOwn(this.dataset, "practiceCompare")) return true;
    }
    return false;
  }
  querySelectorAll(selector) {
    const out = [];
    const walk = node => {
      if (!node?.children) return;
      for (const child of node.children) {
        if (child.tagName !== "#text" && child.matches?.(selector)) out.push(child);
        walk(child);
      }
    };
    walk(this);
    return out;
  }
  querySelector(selector) { return this.querySelectorAll(selector)[0] || null; }
  click() {
    if (this.disabled) return;
    this.dispatchEvent(new Event("click"));
  }
  requestSubmit() {
    this.dispatchEvent(new Event("submit", { cancelable: true }));
  }
}

class FakeText {
  constructor(text) {
    this.tagName = "#text";
    this.textContent = String(text ?? "");
    this.children = [];
  }
}

const storageMap = new Map([["learnstep-local-tutor", "on"]]);
globalThis.localStorage = {
  getItem: key => storageMap.get(key) ?? null,
  setItem: (key, val) => storageMap.set(key, String(val)),
  removeItem: key => storageMap.delete(key)
};
globalThis.Option = class {
  constructor(text = "", value = "") {
    this.tagName = "option";
    this.textContent = text;
    this.value = value;
  }
};

const ids = [
  "lessonPracticeLink", "practice", "practiceTracks", "practiceTrackTitle", "practiceTrackProgress",
  "practiceLevel", "practiceTopic", "practiceFilteredCount", "practiceList",
  "practice-lab", "practiceLabTitle", "practiceLabGoal", "practiceLabExit",
  "practiceStepCount", "practiceStepTitle", "practiceTask", "practiceOutputTitle",
  "practiceCompare", "practiceVisual", "practiceFrame", "practiceMeasure",
  "practiceData", "practiceDataTables", "practiceOptions", "practiceFormat",
  "practiceForm", "practiceCodeLabel", "practiceCode", "practiceRun", "practiceStop",
  "practiceContext", "practiceContextCode", "practiceHint", "practiceHintText",
  "practiceDetailHint", "practiceDetailHintText", "practiceHintStatus",
  "practiceSolution", "practiceExample", "practiceExampleCode",
  "practiceAccepted", "practiceAcceptedCode", "practiceCase", "practiceFeedback",
  "practiceDiagnostics", "practiceDiagnosticText", "practiceBack", "practiceNext", "practiceNextLab",
  "localTutorToggle", "localTutorDialog", "localTutorStatus", "localTutorAction",
  "localTutorActionLabel", "localTutorDeactivate", "localTutorRingText",
  "localTutorPercentage", "localTutorDownload", "localTutorTitle",
  "progress", "weeklyCoach"
];
const elements = Object.fromEntries(ids.map(id => {
  const el = new FakeElement("div");
  el.id = id;
  return [id, el];
}));
elements.progress.hidden = true;
elements.practiceFrame.contentWindow = {};
const beforeBtn = new FakeElement("button");
beforeBtn.dataset.practiceCompare = "before";
const afterBtn = new FakeElement("button");
afterBtn.dataset.practiceCompare = "after";
elements.practiceCompare.append(beforeBtn, afterBtn);

function makeTemplateElement() {
  const content = { childNodes: [], firstElementChild: null };
  return {
    tagName: "template",
    content,
    set innerHTML(html) {
      const m = /^<([a-z][a-z0-9-]*)([^>]*)>([\s\S]*)<\/\1\s*>$/i.exec(String(html || "").trim());
      if (!m) { content.childNodes = []; content.firstElementChild = null; return; }
      const attrs = Array.from(m[2].matchAll(/([a-z-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/gi), ([, name, d, s]) => ({
        name: name.toLowerCase(), value: d ?? s ?? ""
      }));
      const attrMap = new Map(attrs.map(a => [a.name, a.value]));
      const textNode = { nodeType: 3, textContent: m[3] };
      const el = {
        nodeType: 1,
        localName: m[1].toLowerCase(),
        attributes: attrs,
        childNodes: m[3] ? [textNode] : [],
        textContent: m[3],
        getAttribute: k => attrMap.get(k) ?? null
      };
      content.firstElementChild = el;
      content.childNodes = [el];
    }
  };
}

const practiceNav = new FakeElement("a");
const documentElement = { lang: "en", dir: "ltr", dataset: { learningView: "practice" } };
globalThis.document = {
  documentElement,
  readyState: "complete",
  getElementById: id => elements[id] || null,
  createElement: tag => tag === "template" ? makeTemplateElement() : new FakeElement(tag),
  createElementNS: (_ns, tag) => new FakeElement(tag),
  createTextNode: text => new FakeText(text),
  querySelector: selector => selector === '[data-nav-view="practice"]' ? practiceNav : null,
  querySelectorAll: () => []
};
globalThis.window = new EventTarget();
globalThis.window.LearnerProfiles = { active: () => ({ id: "default" }) };
globalThis.location = { hash: "#practice/web" };

let workerMode = "fail";
let pendingAssess = null;
globalThis.Worker = class {
  postMessage(data) {
    if (data.cancel !== undefined) return;
    if (!data.assessment) {
      queueMicrotask(() => {
        if (workerMode === "fail") this.onerror?.({ preventDefault() {} });
        else this.onmessage?.({ data: { id: data.id, choice: null } });
      });
      return;
    }
    if (workerMode === "defer-assess") {
      pendingAssess = () => this.onmessage?.({ data: { id: data.id, choice: 1 } });
      return;
    }
    queueMicrotask(() => this.onmessage?.({ data: { id: data.id, choice: 1 } }));
  }
  terminate() {}
};

const { localTutor } = await import("../local-tutor.js");
const { weeklyJournal } = await import("../local-teaching-ui.js");
const { practicePreviewMessage } = await import("../practice-output.js");
await import("../practice-ui.js");

const waitUntil = async (fn, label = "condition") => {
  for (let i = 0; i < 100; i++) {
    if (fn()) return;
    await new Promise(r => setTimeout(r, 10));
  }
  assert.fail("Timed out waiting for " + label);
};

function navigateToLab(track, id) {
  elements["practice-lab"].hidden = false;
  documentElement.dataset.learningView = "practice-lab";
  window.dispatchEvent(new CustomEvent("steplearn:viewchange", {
    detail: { view: "practice-lab", fragment: `practice/${track}/${id}` }
  }));
}

function previewIdFromFrame() {
  const match = /"learnstep-practice-preview",\s*(\d+)/.exec(elements.practiceFrame.srcdoc);
  assert.ok(match, "preview srcdoc contains preview message id");
  return Number(match[1]);
}

function sendPreviewMessage(payload) {
  window.dispatchEvent(Object.assign(new Event("message"), {
    source: elements.practiceFrame.contentWindow,
    data: {
      channel: practicePreviewMessage,
      id: previewIdFromFrame(),
      ...payload
    }
  }));
}

test("interactionFailed does not record failure or overwrite feedback on an already-passed interact step", async () => {
  storageMap.clear();
  localTutor.disable();
  documentElement.lang = "en";
  navigateToLab("web", "faq");

  // Step 0 (choice): click option 1 ("A button")
  elements.practiceOptions.children[1].click();
  elements.practiceNext.click();

  // Step 1 (html): submit <button id="question">What will we learn?</button>
  elements.practiceCode.value = '<button id="question">What will we learn?</button>';
  elements.practiceForm.requestSubmit();
  await waitUntil(() => !elements.practiceNext.hidden, "faq step 1 passed");
  elements.practiceNext.click();

  // Step 2 (js): submit answer.hidden = !answer.hidden;
  elements.practiceCode.value = "answer.hidden = !answer.hidden;";
  elements.practiceForm.requestSubmit();
  await waitUntil(() => elements.practiceFrame.srcdoc.includes("answer.hidden = !answer.hidden;"), "faq step 2 preview");
  sendPreviewMessage({ ready: true });
  await waitUntil(() => !elements.practiceNext.hidden, "faq step 2 passed");
  elements.practiceNext.click();

  // Step 3 (js): submit button.setAttribute("aria-expanded", String(!answer.hidden));
  elements.practiceCode.value = 'button.setAttribute("aria-expanded", String(!answer.hidden));';
  elements.practiceForm.requestSubmit();
  await waitUntil(() => elements.practiceFrame.srcdoc.includes("String(!answer.hidden)"), "faq step 3 preview");
  sendPreviewMessage({ ready: true });
  await waitUntil(() => !elements.practiceNext.hidden, "faq step 3 passed");
  elements.practiceNext.click();

  // Step 4 (interact): pass it via interacted: true
  assert.match(elements.practiceStepCount.textContent, /Step 5 of 5/);
  sendPreviewMessage({ interacted: true });
  await waitUntil(() => !elements.practiceNext.hidden, "faq interact passed");
  const expectedSuccess = elements.practiceFeedback.textContent;
  assert.equal(elements.practiceFeedback.dataset.kind, "success");
  const summaryRightAfterPass = weeklyJournal.summary("default");
  assert.equal(summaryRightAfterPass.attempts, 5);
  assert.equal(summaryRightAfterPass.unresolved, 0);

  // Clicking the preview button again right after passing emits interactionFailed: true
  sendPreviewMessage({ interactionFailed: true });
  assert.equal(weeklyJournal.summary("default").attempts, 5, "no spurious attempt recorded right after pass");
  assert.equal(weeklyJournal.summary("default").unresolved, 0, "unresolved remains 0 right after pass");
  assert.equal(elements.practiceFeedback.textContent, expectedSuccess, "success feedback preserved right after pass");
  assert.equal(elements.practiceFeedback.dataset.kind, "success");

  // Advance to completion summary (#practiceNext), then go back (#practiceBack) to review the passed interact step
  elements.practiceNext.click();
  assert.equal(elements.practiceStepCount.textContent, "Exercise complete");
  elements.practiceBack.click();
  assert.match(elements.practiceStepCount.textContent, /Step 5 of 5/);

  sendPreviewMessage({ interactionFailed: true });
  assert.equal(weeklyJournal.summary("default").attempts, 5, "no spurious attempt recorded while reviewing interact step");
  assert.equal(weeklyJournal.summary("default").unresolved, 0, "unresolved remains 0 while reviewing interact step");
  assert.equal(elements.practiceFeedback.textContent, expectedSuccess, "success feedback preserved while reviewing interact step");
  assert.equal(elements.practiceFeedback.dataset.kind, "success");
});

test("retrying localTutor from failed to ready while #practiceHint is open does not leave #practiceHintStatus stuck on reviewing", async () => {
  localTutor.disable();
  workerMode = "fail";
  await localTutor.enable();
  assert.equal(localTutor.state, "failed");

  navigateToLab("web", "reading-card");
  elements.practiceHint.hidden = false;
  elements.practiceHint.open = true;
  elements.practiceDetailHint.open = false;
  elements.practiceHint.dispatchEvent(new Event("toggle"));

  assert.equal(elements.practiceHintStatus.hidden, false);
  assert.match(elements.practiceHintStatus.textContent, /could not start/);

  workerMode = "ready";
  elements.localTutorAction.click();
  await waitUntil(() => localTutor.state === "ready", "localTutor ready after retry");

  assert.doesNotMatch(elements.practiceHintStatus.textContent, /reviewing this step|بيراجع الخطوة/);
  assert.equal(elements.practiceHintStatus.hidden, true);
  localTutor.disable();
});

test("active localTutor.assess displays reviewing state while in-flight and updates to local model status on resolution", async () => {
  localTutor.disable();
  workerMode = "ready";
  await localTutor.enable();
  assert.equal(localTutor.state, "ready");

  navigateToLab("web", "form-label");
  workerMode = "defer-assess";
  pendingAssess = null;

  elements.practiceHint.hidden = false;
  elements.practiceHint.open = true;
  elements.practiceDetailHint.open = false;
  elements.practiceHint.dispatchEvent(new Event("toggle"));
  await waitUntil(() => typeof pendingAssess === "function", "stage 1 assess started");

  assert.equal(elements.practiceHintStatus.hidden, false);
  assert.match(elements.practiceHintStatus.textContent, /reviewing this step/);

  pendingAssess();
  await waitUntil(() => elements.practiceHintText.dataset.model === "local", "stage 1 assess resolved");
  assert.match(elements.practiceHintStatus.textContent, /Hint selected by the local model/);
  localTutor.disable();
});

test("collapsing outer #practiceHint before stage-2 localTutor.assess resolves cancels #practiceDetailHintText updates", async () => {
  localTutor.disable();
  workerMode = "ready";
  await localTutor.enable();
  assert.equal(localTutor.state, "ready");

  navigateToLab("web", "reading-card");
  const initialDetail = elements.practiceDetailHintText.textContent;
  workerMode = "defer-assess";
  pendingAssess = null;

  elements.practiceHint.hidden = false;
  elements.practiceHint.open = true;
  elements.practiceDetailHint.open = true;
  elements.practiceDetailHint.dispatchEvent(new Event("toggle"));
  await waitUntil(() => typeof pendingAssess === "function", "stage 2 assess started");

  assert.match(elements.practiceHintStatus.textContent, /reviewing this step/);

  // Collapse the outer #practiceHint while #practiceDetailHint.open remains true
  elements.practiceHint.open = false;
  pendingAssess();
  await new Promise(r => setTimeout(r, 20));

  assert.equal(elements.practiceDetailHintText.textContent, initialDetail, "stale stage-2 assessment must not overwrite detail hint when outer #practiceHint is closed");
  assert.equal(elements.practiceDetailHintText.dataset.model, undefined);
  localTutor.disable();
});
