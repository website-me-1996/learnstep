import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { readFile } from "node:fs/promises";
import test from "node:test";
import initSqlJs from "sql.js";
import { runSqliteLab } from "../practice-sqlite.js";
import { prepareDatabaseLesson } from "../database-lesson-plan.js";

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
  contains(item) { return this.classes.has(item); }
}

class FakeElement extends EventTarget {
  constructor(tag) {
    super();
    this.tagName = String(tag).toLowerCase();
    this.children = [];
    this.attributes = new Map();
    this.dataset = {};
    this.classList = new FakeClassList();
    this.hidden = false;
    this.disabled = false;
    this.readOnly = false;
    this.value = "";
    this.id = "";
    this.type = "";
    this.isConnected = true;
    this.focused = false;
    this._text = "";
    this.tBodies = [];
    this.tHead = { rows: [] };
  }
  get className() { return [...this.classList.classes].join(" "); }
  set className(value) { this.classList = new FakeClassList(); this.classList.add(...String(value || "").split(/\s+/)); }
  get childElementCount() { return this.children.length; }
  get textContent() { return this._text + this.children.map(c => typeof c === "string" ? c : c.textContent).join(""); }
  set textContent(value) { this._text = String(value ?? ""); this.children = []; }
  append(...nodes) {
    for (const n of nodes) this.children.push(typeof n === "string" ? { tagName: "#text", textContent: n, children: [], dataset: {}, attributes: new Map(), classList: new FakeClassList() } : n);
  }
  replaceChildren(...nodes) { this._text = ""; this.children = []; this.append(...nodes); }
  remove() {}
  focus() { this.focused = true; }
  setAttribute(k, v) { this.attributes.set(k, String(v)); }
  getAttribute(k) { return this.attributes.get(k) ?? null; }
  closest(selector) { return selector === "article" ? article : null; }
  createCaption() { const cap = new FakeElement("caption"); this.append(cap); return cap; }
  createTHead() {
    const thead = new FakeElement("thead");
    thead.rows = [];
    thead.insertRow = () => { const tr = new FakeElement("tr"); tr.cells = []; tr.insertCell = () => { const td = new FakeElement("td"); tr.cells.push(td); tr.append(td); return td; }; thead.rows.push(tr); thead.append(tr); return tr; };
    this.tHead = thead;
    this.append(thead);
    return thead;
  }
  createTBody() {
    const tbody = new FakeElement("tbody");
    tbody.rows = [];
    tbody.insertRow = () => { const tr = new FakeElement("tr"); tr.cells = []; tr.insertCell = () => { const td = new FakeElement("td"); tr.cells.push(td); tr.append(td); return td; }; tbody.rows.push(tr); tbody.append(tr); return tr; };
    this.tBodies.push(tbody);
    this.append(tbody);
    return tbody;
  }
  insertRow() {
    const tr = new FakeElement("tr");
    tr.cells = [];
    tr.append = (...nodes) => {
      for (const n of nodes) {
        tr.cells.push(n);
        FakeElement.prototype.append.call(tr, n);
      }
    };
    this.rows = this.rows || [];
    this.rows.push(tr);
    FakeElement.prototype.append.call(this, tr);
    return tr;
  }
  matches(selector) {
    for (const part of selector.split(",").map(s => s.trim())) {
      if (part === this.tagName) return true;
      if (part.startsWith("#") && this.id === part.slice(1)) return true;
      if (part.startsWith(".") && this.classList.contains(part.slice(1).split(" ")[0])) return true;
      if (part.startsWith("[data-")) {
        const attr = part.slice(1, -1).replace(/^data-/, "").replace(/-([a-z])/g, (_, c) => c.toUpperCase());
        if (Object.hasOwn(this.dataset, attr)) return true;
      }
      if (part === ".db-choices button" && this.tagName === "button") return true;
    }
    return false;
  }
  querySelectorAll(selector) {
    const out = [];
    const walk = node => {
      if (!node || !node.children) return;
      for (const child of node.children) {
        if (child.tagName !== "#text" && child.matches?.(selector)) out.push(child);
        walk(child);
      }
    };
    walk(this);
    return out;
  }
  querySelector(selector) {
    if (selector === ".db-choices button") {
      const choices = this.querySelector(".db-choices");
      return choices ? choices.children.find(c => c.tagName === "button") || null : null;
    }
    return this.querySelectorAll(selector)[0] || null;
  }
  click() {
    if (this.disabled) return;
    this.dispatchEvent(new Event("click"));
  }
}

const storageMap = new Map();
const storage = {
  getItem: key => storageMap.get(key) ?? null,
  setItem: (key, val) => storageMap.set(key, String(val)),
  removeItem: key => storageMap.delete(key)
};
globalThis.localStorage = storage;

const article = new FakeElement("article");
const host = new FakeElement("section");
const original = new FakeElement("button");
const body = new FakeElement("div");
const documentElement = { lang: "ar", dir: "rtl", dataset: { learningView: "lesson" } };

globalThis.document = {
  documentElement,
  readyState: "complete",
  getElementById: id => ({ databaseScene: host, databaseOriginalToggle: original, databaseSceneBody: body }[id] || null),
  createElement: tag => new FakeElement(tag),
  createTextNode: text => { const el = new FakeElement("#text"); el.textContent = text; return el; },
  querySelector: () => null,
  querySelectorAll: () => []
};
globalThis.window = new EventTarget();
globalThis.window.LearnerProfiles = { active: () => ({ id: "default" }) };
globalThis.location = { hash: "#lesson" };

const sql = await initSqlJs();
globalThis.Worker = class {
  postMessage(data) {
    queueMicrotask(() => {
      try {
        const result = runSqliteLab(sql, data.request);
        this.onmessage({ data: { id: data.id, result } });
      } catch (err) {
        this.onmessage({ data: { id: data.id, error: err.message } });
      }
    });
  }
  terminate() {}
};

await import("../database-lesson-ui.js");

const lessons = JSON.parse(await readFile(new URL("../database-lessons.json", import.meta.url), "utf8")).lessons;
const execute = async request => runSqliteLab(sql, request);

const waitUntil = async (fn, label = "condition") => {
  for (let i = 0; i < 100; i++) {
    if (fn()) return;
    await new Promise(r => setTimeout(r, 10));
  }
  assert.fail("Timed out waiting for " + label);
};

function findButtonByText(text) {
  return body.querySelectorAll("button").find(b => b.textContent === text) || null;
}

test("viewing solution on multi-scene database lesson blocks completion until every scene is verified", async () => {
  storageMap.clear();
  documentElement.lang = "ar";
  const lesson = lessons[68];
  const plan = await prepareDatabaseLesson(lesson, execute);
  let completedCalls = 0;
  window.LearnStepDatabaseLesson.show({
    lesson,
    completed: false,
    hasNext: true,
    complete: () => { completedCalls++; },
    next: () => {}
  });
  await waitUntil(() => body.querySelector("#databaseQuestion"), "scene render");

  for (let i = 0; i < plan.scenes.length; i++) {
    const viewBtn = findButtonByText("شوف الحل");
    assert.ok(viewBtn, "View solution button exists on scene " + i);
    viewBtn.click();
    if (i < plan.scenes.length - 1) {
      const nextBtn = body.querySelector("[data-db-next]");
      assert.equal(nextBtn.disabled, false);
      nextBtn.click();
    }
  }

  const saveBtn = body.querySelector("[data-db-next]");
  assert.equal(saveBtn.textContent, "احفظ إكمال الدرس");
  assert.equal(saveBtn.disabled, true);
  assert.equal(saveBtn.getAttribute("aria-disabled"), "true");
  saveBtn.click();
  assert.equal(completedCalls, 0, "clicking disabled Save lesson completion does not complete");
  assert.equal(body.querySelector(".db-recap"), null, ".db-recap must not render for unverified solution");
  const noticeAr = body.querySelector("[data-db-unverified-notice]");
  assert.ok(noticeAr, "Arabic unverified notice renders");

  documentElement.lang = "en";
  const reviewBtn = body.querySelector("[data-db-review-unverified]");
  assert.ok(reviewBtn, "Go to unverified scene button exists");
  reviewBtn.click();

  for (let i = 0; i < plan.scenes.length; i++) {
    const scene = plan.scenes[i];
    const retryBtn = body.querySelector("[data-db-retry]");
    assert.ok(retryBtn, "Try solving this scene button exists on scene " + i);
    retryBtn.click();
    const record = JSON.parse(storageMap.get("learnstep-db-visual-v1:default:" + lesson.id));
    assert.equal(record.answers[scene.id].state, "", "retry resets answer.state to empty");

    if (scene.kind === "choice") {
      const choices = body.querySelector(".db-choices").children;
      choices[scene.correct].click();
    } else if (scene.kind === "cell") {
      const input = body.querySelector("#databaseAttempt");
      input.value = String(scene.expected);
      body.querySelector("form").dispatchEvent(new Event("submit", { cancelable: true }));
    } else if (scene.kind === "predict") {
      const input = body.querySelector("#databaseAttempt");
      input.value = scene.expected.rows.map(r => r.join(" | ")).join("\n");
      body.querySelector("form").dispatchEvent(new Event("submit", { cancelable: true }));
    } else if (scene.kind === "sql") {
      const input = body.querySelector("#databaseAttempt");
      input.value = scene.solution;
      body.querySelector("form").dispatchEvent(new Event("submit", { cancelable: true }));
      await waitUntil(() => body.querySelector("[data-db-next]") && !body.querySelector("[data-db-next]").disabled, "sql verification");
    }

    if (i < plan.scenes.length - 1) {
      body.querySelector("[data-db-next]").click();
    }
  }

  assert.ok(body.querySelector(".db-recap"), ".db-recap renders once all scenes are verified");
  assert.equal(body.querySelector("[data-db-unverified-notice]"), null);
  const finalSave = body.querySelector("[data-db-next]");
  assert.equal(finalSave.disabled, false);
  finalSave.click();
  assert.equal(completedCalls, 1, "verified lesson saves completion once");
});

test("single-scene lesson disables completion after View solution until re-solved", async () => {
  window.LearnStepDatabaseLesson.show(null);
  storageMap.clear();
  documentElement.lang = "ar";
  const lesson = lessons[0];
  const plan = await prepareDatabaseLesson(lesson, execute);
  assert.equal(plan.scenes.length, 1);
  let completedCalls = 0;
  window.LearnStepDatabaseLesson.show({
    lesson,
    completed: false,
    hasNext: true,
    complete: () => { completedCalls++; },
    next: () => {}
  });
  await waitUntil(() => body.querySelector("#databaseQuestion"), "single-scene render");

  findButtonByText("شوف الحل").click();
  assert.equal(body.querySelector("[data-db-next]").disabled, true);
  assert.ok(body.querySelector("[data-db-unverified-notice]"));
  assert.ok(body.querySelector("[data-db-retry]"));
  body.querySelector("[data-db-next]").click();
  assert.equal(completedCalls, 0);

  body.querySelector("[data-db-retry]").click();
  body.querySelector(".db-choices").children[plan.scenes[0].correct].click();
  const saveBtn = body.querySelector("[data-db-next]");
  assert.equal(saveBtn.disabled, false);
  saveBtn.click();
  assert.equal(completedCalls, 1);
});

test("already completed database lessons remain navigable even with legacy solution records", async () => {
  window.LearnStepDatabaseLesson.show(null);
  storageMap.clear();
  documentElement.lang = "ar";
  const lesson = lessons[0];
  const plan = await prepareDatabaseLesson(lesson, execute);
  storageMap.set("learnstep-db-visual-v1:default:" + lesson.id, JSON.stringify({
    revision: plan.revision,
    cursor: 0,
    answers: { [plan.scenes[0].id]: { state: "solution", draft: "", shaped: false, cells: [] } }
  }));
  let nextCalls = 0;
  window.LearnStepDatabaseLesson.show({
    lesson,
    completed: true,
    hasNext: true,
    complete: () => {},
    next: () => { nextCalls++; }
  });
  await waitUntil(() => body.querySelector("[data-db-next]"), "completed legacy render");
  const nextBtn = body.querySelector("[data-db-next]");
  assert.equal(nextBtn.textContent, "الدرس التالي");
  assert.equal(nextBtn.disabled, false);
  nextBtn.click();
  assert.equal(nextCalls, 1);
});
