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
  createCaption() { const el = new FakeElement("caption"); this.append(el); return el; }
  createTHead() { const el = new FakeElement("thead"); this.append(el); return el; }
  createTBody() { const el = new FakeElement("tbody"); this.append(el); return el; }
  insertRow() { const el = new FakeElement("tr"); this.append(el); return el; }
  insertCell() { const el = new FakeElement("td"); this.append(el); return el; }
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
  "practiceErrorPinpoint", "practiceErrorStatus",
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
elements.practiceErrorPinpoint.hidden = true;
elements.practiceErrorStatus.hidden = true;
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

const { createHash } = await import("node:crypto");
const mockDotnetBytes = new TextEncoder().encode("mock-dotnet");
const mockDotnetSha = createHash("sha256").update(mockDotnetBytes).digest("hex");
const mockDotnetManifest = {
  schemaVersion: 1,
  references: ["System.Runtime.dll"],
  files: ["_framework/dotnet.js", "worker.js", "refs/System.Runtime.dll"].map(file => ({
    file, bytes: mockDotnetBytes.length, sha256: mockDotnetSha
  }))
};
globalThis.fetch = async url => {
  if (String(url).endsWith("/csharp-dotnet/manifest.json")) {
    return { ok: true, json: async () => mockDotnetManifest };
  }
  if (String(url).includes("/csharp-dotnet/")) {
    return new Response(mockDotnetBytes);
  }
  throw new Error("Unexpected fetch: " + url);
};

let csharpMockHandler = async () => ({ ok: true, output: "" });
function makeDotnetIframe() {
  const frame = new FakeElement("iframe");
  frame.src = "";
  const emit = (nonce, payload) => {
    queueMicrotask(() => {
      window.dispatchEvent(Object.assign(new Event("message"), {
        source: frame.contentWindow,
        data: { channel: "steplearn-dotnet", nonce, payload }
      }));
    });
  };
  frame.contentWindow = {
    postMessage(msg) {
      if (msg?.channel !== "steplearn-dotnet") return;
      const p = msg.payload;
      if (p?.type === "initialize") {
        emit(msg.nonce, { type: "ready" });
      } else if (p && typeof p.id === "number") {
        Promise.resolve(csharpMockHandler(p.source, p.input)).then(result => {
          emit(msg.nonce, { type: "result", id: p.id, result });
        });
      }
    }
  };
  frame.remove = () => { frame.removed = true; };
  frame._onAppend = () => {
    const nonce = frame.src.split("#")[1] || "";
    if (nonce) emit(nonce, { type: "host-ready" });
  };
  return frame;
}

const practiceNav = new FakeElement("a");
const documentElement = { lang: "en", dir: "ltr", dataset: { learningView: "practice" } };
globalThis.document = {
  documentElement,
  readyState: "complete",
  body: { append(el) { el?._onAppend?.(); } },
  getElementById: id => elements[id] || null,
  createElement: tag => tag === "template" ? makeTemplateElement() : tag === "iframe" ? makeDotnetIframe() : new FakeElement(tag),
  createElementNS: (_ns, tag) => new FakeElement(tag),
  createTextNode: text => new FakeText(text),
  querySelector: selector => selector === '[data-nav-view="practice"]' ? practiceNav : null,
  querySelectorAll: () => []
};
globalThis.window = new EventTarget();
globalThis.window.LearnerProfiles = { active: () => ({ id: "default" }) };
globalThis.location = { hash: "#practice/web" };

let workerMode = "fail";
let workerNarrateText = null;
let pendingAssess = null;
const pendingAssessQueue = [];
const sentAssessments = [];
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
    sentAssessments.push({ id: data.id, compose: Boolean(data.compose), assessment: data.assessment });
    const resolvePayload = () => {
      const payload = { id: data.id, choice: 1 };
      if (workerNarrateText) payload.text = workerNarrateText;
      this.onmessage?.({ data: payload });
    };
    if (workerMode === "defer-assess") {
      pendingAssess = resolvePayload;
      pendingAssessQueue.push(resolvePayload);
      return;
    }
    queueMicrotask(resolvePayload);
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

test("R2: C# and combined labs invoke localTutor for both Hint and More specific hint without stage 2 cancelling stage 1", async () => {
  storageMap.clear();
  sentAssessments.length = 0;
  pendingAssessQueue.length = 0;
  workerNarrateText = null;
  localTutor.disable();
  documentElement.lang = "en";
  workerMode = "ready";
  await localTutor.enable();
  assert.equal(localTutor.state, "ready");

  // Navigate to C# ticket-receipt step 1 (choice -> click option 0 -> C# total step)
  navigateToLab("csharp", "ticket-receipt");
  elements.practiceOptions.children[0].click();
  elements.practiceNext.click();
  assert.match(elements.practiceStepCount.textContent, /Step 2 of 3/);

  workerMode = "defer-assess";
  elements.practiceHint.hidden = false;
  elements.practiceHint.open = true;
  elements.practiceDetailHint.open = false;
  elements.practiceHint.dispatchEvent(new Event("toggle"));
  await waitUntil(() => pendingAssessQueue.length >= 1, "stage 1 C# hint started");
  const resolveStage1 = pendingAssessQueue.shift();

  // Opening stage 2 while stage 1 is still in-flight must NOT cancel stage 1;
  // local-tutor drain() keeps stage 2 queued until stage 1 finishes.
  elements.practiceDetailHint.open = true;
  elements.practiceDetailHint.dispatchEvent(new Event("toggle"));

  resolveStage1();
  await waitUntil(() => elements.practiceHintText.dataset.model === "local", "stage 1 updated with local model");
  // Wait for stage 2 to dispatch after stage 1 completes
  await waitUntil(() => pendingAssessQueue.length >= 1, "stage 2 C# hint started");
  const resolveStage2 = pendingAssessQueue.shift();
  // Triggering localTutor.subscribe while stage 2 is pending must not prematurely hide status
  window.dispatchEvent(new Event("steplearn:progress-saved"));
  resolveStage2();
  await waitUntil(() => elements.practiceDetailHintText.dataset.model === "local", "stage 2 updated with local model");

  assert.equal(elements.practiceHintText.dataset.model, "local");
  assert.equal(elements.practiceDetailHintText.dataset.model, "local");
  assert.equal(elements.practiceHintStatus.hidden, false);
  assert.match(elements.practiceHintStatus.textContent, /local model/i);

  const stage1Call = sentAssessments.find(call => call.assessment.purpose === "hint" && call.assessment.stage === 1);
  const stage2Call = sentAssessments.find(call => call.assessment.purpose === "hint" && call.assessment.stage === 2);
  assert.equal(stage1Call?.assessment.track, "csharp");
  assert.equal(stage2Call?.assessment.track, "csharp");

  // Verify combined lab normalizes track to "csharp" on its C# step
  sentAssessments.length = 0;
  workerMode = "ready";
  storageMap.set("learnstep-practice-v1:default:workshop-registration", JSON.stringify({
    answers: [
      { id: "plan", code: null, result: null },
      { id: "insert", code: "INSERT INTO Registrations (Name) VALUES (@name);", result: { columns: ["Id", "Name"], rows: [[1, "Mariam"], [2, "Ali"], [3, "Hana"]] } }
    ],
    cursor: 2
  }));
  navigateToLab("combined", "workshop-registration");
  assert.match(elements.practiceStepCount.textContent, /Step 3 of 3/);
  elements.practiceHint.open = true;
  elements.practiceDetailHint.open = false;
  elements.practiceHint.dispatchEvent(new Event("toggle"));
  await waitUntil(() => elements.practiceHintText.dataset.model === "local", "combined C# hint updated");
  elements.practiceDetailHint.open = true;
  elements.practiceDetailHint.dispatchEvent(new Event("toggle"));
  await waitUntil(() => elements.practiceDetailHintText.dataset.model === "local", "combined C# detail hint updated");
  const combinedStage1 = sentAssessments.find(call => call.assessment.purpose === "hint" && call.assessment.stage === 1);
  const combinedStage2 = sentAssessments.find(call => call.assessment.purpose === "hint" && call.assessment.stage === 2);
  assert.equal(combinedStage1?.assessment.track, "csharp");
  assert.equal(combinedStage2?.assessment.track, "csharp");

  localTutor.disable();
});

test("R2: C# hints fall back immediately to built-in guidance when localTutor is off, standby/loading, or failed", async () => {
  storageMap.clear();
  documentElement.lang = "en";

  // 1) Off state: immediate usable built-in hints for both stages
  localTutor.disable();
  navigateToLab("csharp", "ticket-receipt");
  elements.practiceOptions.children[0].click();
  elements.practiceNext.click();
  elements.practiceHint.open = true;
  elements.practiceHint.dispatchEvent(new Event("toggle"));
  elements.practiceDetailHint.open = true;
  elements.practiceDetailHint.dispatchEvent(new Event("toggle"));
  assert.ok(elements.practiceHintText.textContent.trim().length > 10);
  assert.ok(elements.practiceDetailHintText.textContent.trim().length > 10);
  assert.notEqual(elements.practiceHintText.dataset.model, "local");
  assert.notEqual(elements.practiceDetailHintText.dataset.model, "local");
  assert.equal(elements.practiceHintStatus.hidden, true);

  // 2) Failed state: immediate usable built-in hints + failed status notice
  workerMode = "fail";
  await localTutor.enable();
  assert.equal(localTutor.state, "failed");
  elements.practiceHint.open = true;
  elements.practiceHint.dispatchEvent(new Event("toggle"));
  assert.ok(elements.practiceHintText.textContent.trim().length > 10);
  assert.equal(elements.practiceHintStatus.hidden, false);
  assert.match(elements.practiceHintStatus.textContent, /could not start/i);

  // 3) Standby / Loading state: immediate usable built-in hint + getting-ready status
  localTutor.disable();
  workerMode = "defer-assess";
  pendingAssessQueue.length = 0;
  // Trigger loading without resolving init immediately by resetting workerMode before enable
  let resolveInit;
  const PrevWorker = globalThis.Worker;
  globalThis.Worker = class {
    postMessage(data) {
      if (!data.assessment && data.cancel === undefined) {
        resolveInit = () => this.onmessage?.({ data: { id: data.id, choice: null } });
      }
    }
    terminate() {}
  };
  const loadingPromise = localTutor.enable();
  assert.equal(localTutor.state, "loading");
  elements.practiceHint.open = true;
  elements.practiceHint.dispatchEvent(new Event("toggle"));
  assert.ok(elements.practiceHintText.textContent.trim().length > 10);
  assert.equal(elements.practiceHintStatus.hidden, false);
  assert.match(elements.practiceHintStatus.textContent, /getting ready|reviewing/i);
  resolveInit?.();
  await loadingPromise;
  globalThis.Worker = PrevWorker;
  localTutor.disable();
});

test("R3: Faulty C# syntax and logic submissions pinpoint the exact mistake, invoke localTutor when ready, fall back when off, and cancel stale updates on input/navigation", async () => {
  storageMap.clear();
  sentAssessments.length = 0;
  pendingAssessQueue.length = 0;
  workerNarrateText = null;
  documentElement.lang = "en";

  // 1) localTutor OFF -> built-in pinpointing for compiler error & logic mismatch
  localTutor.disable();
  navigateToLab("csharp", "ticket-receipt");
  elements.practiceOptions.children[0].click();
  elements.practiceNext.click();

  // Compiler error: missing semicolon (template line 2 -> learner line 1)
  csharpMockHandler = async () => ({
    ok: false,
    diagnostics: [{ id: "CS1002", severity: "Error", message: "; expected", line: 2, column: 28 }]
  });
  elements.practiceCode.value = "int total = quantity * 35";
  elements.practiceForm.requestSubmit();
  await waitUntil(() => elements.practiceFeedback.dataset.kind === "retry", "compiler error feedback");
  assert.equal(elements.practiceErrorPinpoint.hidden, false);
  assert.match(elements.practiceErrorPinpoint.textContent, /Line 1|int total = quantity \* 35/);
  assert.equal(elements.practiceErrorStatus.hidden, true);

  // Logic mismatch: + instead of * -> preserves "output line" and pinpoints line 1
  csharpMockHandler = async () => ({ ok: true, output: "38\n" });
  elements.practiceCode.value = "int total = quantity + 35;";
  elements.practiceForm.requestSubmit();
  await waitUntil(() => elements.practiceFeedback.dataset.kind === "retry" && /output line/i.test(elements.practiceFeedback.textContent), "logic mismatch built-in feedback");
  assert.equal(elements.practiceErrorPinpoint.hidden, false);
  assert.match(elements.practiceErrorPinpoint.textContent, /Line 1|quantity \+ 35/);
  assert.equal(elements.practiceErrorStatus.hidden, true);

  // 2) localTutor READY -> upgrades explanation with local model and updates #practiceErrorStatus
  workerMode = "ready";
  await localTutor.enable();
  sentAssessments.length = 0;
  elements.practiceCode.value = "int total = quantity + 35;";
  elements.practiceForm.requestSubmit();
  await waitUntil(() => elements.practiceErrorStatus.hidden === false && /local model/i.test(elements.practiceErrorStatus.textContent), "local model error explanation");
  const errorCall = sentAssessments.find(c => c.assessment.purpose === "error");
  assert.equal(errorCall?.assessment.track, "csharp");
  assert.equal(errorCall?.compose, true);
  assert.match(elements.practiceFeedback.textContent, /output line/i);

  // 3) Stale async error explanation cancelled on input edit or navigation
  workerMode = "defer-assess";
  pendingAssessQueue.length = 0;
  elements.practiceCode.value = "int total = quantity - 35;";
  elements.practiceForm.requestSubmit();
  await waitUntil(() => pendingAssessQueue.length >= 1, "deferred error explanation queued");
  const resolveDeferredError = pendingAssessQueue.shift();

  // Edit code before localTutor resolves
  elements.practiceCode.value = "int total = quantity * 35;";
  elements.practiceCode.dispatchEvent(new Event("input"));
  const feedbackAfterInput = elements.practiceFeedback.textContent;

  resolveDeferredError();
  await new Promise(r => setTimeout(r, 20));
  assert.equal(elements.practiceFeedback.textContent, feedbackAfterInput, "stale error explanation must not overwrite feedback after input edit");
  assert.equal(elements.practiceErrorStatus.hidden, true);

  // Also check navigation cancellation
  elements.practiceCode.value = "int total = quantity - 35;";
  elements.practiceForm.requestSubmit();
  await waitUntil(() => pendingAssessQueue.length >= 1, "second deferred error explanation queued");
  const resolveDeferredNav = pendingAssessQueue.shift();
  elements.practiceBack.click();
  resolveDeferredNav();
  await new Promise(r => setTimeout(r, 20));
  assert.equal(elements.practiceErrorStatus.hidden, true);

  localTutor.disable();
});

test("Gate 2 UI regressions: combined SQL step keeps SQL hints, empty C# submit keeps pinpoint hidden, and failed->ready localTutor does not leave #practiceErrorStatus stuck", async () => {
  storageMap.clear();
  sentAssessments.length = 0;
  pendingAssessQueue.length = 0;
  documentElement.lang = "en";

  // 1. combined/workshop-registration SQL step hints stay SQL-focused
  localTutor.disable();
  storageMap.set("learnstep-practice-v1:default:workshop-registration", JSON.stringify({
    answers: [{ id: "plan", code: null, result: null }],
    cursor: 1
  }));
  navigateToLab("combined", "workshop-registration");
  assert.match(elements.practiceStepCount.textContent, /Step 2 of 3/);
  elements.practiceHint.open = true;
  elements.practiceDetailHint.open = true;
  elements.practiceHint.dispatchEvent(new Event("toggle"));
  elements.practiceDetailHint.dispatchEvent(new Event("toggle"));
  assert.doesNotMatch(elements.practiceHintText.textContent, /leading\/trailing spaces/i);
  assert.doesNotMatch(elements.practiceDetailHintText.textContent, /leading\/trailing spaces/i);
  assert.match(elements.practiceHintText.textContent + " " + elements.practiceDetailHintText.textContent, /INSERT|@name|Registrations|SQL|parameter/i);

  // 2. Submitting empty C# code keeps empty-code prompt, avoids whitespace error, keeps #practiceErrorPinpoint hidden
  navigateToLab("csharp", "ticket-receipt");
  elements.practiceOptions.children[0].click();
  elements.practiceNext.click();
  elements.practiceCode.value = "   ";
  elements.practiceForm.requestSubmit();
  await waitUntil(() => elements.practiceFeedback.dataset.kind === "retry", "empty submit feedback");
  assert.match(elements.practiceFeedback.textContent, /Enter the code|اكتب كود/i);
  assert.doesNotMatch(elements.practiceFeedback.textContent, /whitespace|leading or trailing spaces/i);
  assert.equal(elements.practiceErrorPinpoint.hidden, true);

  // 3. When localTutor starts failed, fails a C# attempt, then retries failed -> ready, #practiceErrorStatus does NOT get stuck on analyzing
  workerMode = "fail";
  await localTutor.enable();
  assert.equal(localTutor.state, "failed");
  csharpMockHandler = async () => ({ ok: true, output: "38\n" });
  elements.practiceCode.value = "int total = quantity + 35;";
  elements.practiceForm.requestSubmit();
  await waitUntil(() => elements.practiceFeedback.dataset.kind === "retry", "failed-tutor mismatch feedback");
  assert.equal(elements.practiceErrorPinpoint.hidden, false);

  workerMode = "ready";
  elements.localTutorAction.click();
  await waitUntil(() => localTutor.state === "ready", "localTutor ready after retry");
  assert.doesNotMatch(elements.practiceErrorStatus.textContent, /analyzing|بيحلّل/i);
  assert.equal(elements.practiceErrorStatus.hidden, true);

  localTutor.disable();
});
