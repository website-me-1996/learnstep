import { test } from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { buildBenefitOptions, teachingFact, hintOptions, usableArabicNarration } from "../tutor-content.js";
import { createWeeklyJournal, summarizeWeek, weeklyPlanOptions } from "../weekly-coach.js";
import { runProgram } from "../csharp-runtime.js";

import { recommendTutor } from "../tutor-models.js";

test("model suggestions account for memory, storage and data saving", () => {
  const desktop = { deviceMemory: 8, hardwareConcurrency: 8 };
  assert.equal(recommendTutor(desktop, 3e9), "balanced");
  assert.equal(recommendTutor({}), "light");
  assert.equal(recommendTutor({ ...desktop, deviceMemory: 4 }), "light");
  assert.equal(recommendTutor(desktop, 100e6), "light");
  assert.equal(recommendTutor({ ...desktop, connection: { saveData: true } }, 3e9), "light");
});

const day = 86_400_000;
const now = Date.UTC(2026, 11, 8, 12);
const js = { track: "js", lessonId: "js:0", lessonIndex: 0, stepId: "idea", publicConcept: "مقدمة في لغة JavaScript ودورها في صفحات الويب", explanation: "تخزن JavaScript القيم في الذاكرة." };
const submitted = 'const message = "أهلًا";\nconsole.log(message);';
const createStorage = () => {
  const values = new Map();
  return { values, getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, String(value)) };
};
const work = (stepId, extra = {}) => ({ ...js, stepId, ...extra });
const ev = (stepId, passed, error, at, extra = {}) => ({ ...work(stepId), kind: "attempt", at, passed, error, concept: js.publicConcept, ...extra });

test("post-run explanations refer to the actual identifier and use a different runnable example", () => {
  const options = buildBenefitOptions(js, submitted);
  assert.equal(options.length, 3);
  assert.match(options[0].summary, /message/);
  assert.match(options[0].summary, /console\.log/);
  assert.notEqual(options[0].summary, js.explanation);
  assert.equal(new Set(options.map(option => option.summary)).size, 3);
  for (const option of options) {
    const logs = [];
    vm.runInNewContext(option.code, { console: { log: value => logs.push(value) } }, { timeout: 100 });
    assert.deepEqual(logs, [25]);
    assert.notEqual(option.code, submitted);
  }
  const more = buildBenefitOptions(js, submitted, true, 0);
  assert.notEqual(more[0].detail, options[0].summary);
  assert.match(more[0].next, /30/);
  assert.notEqual(more[1].detail, more[2].detail);
});

test("teaching examples match the relevant concepts across the six tracks", () => {
  assert.match(teachingFact({ track: "js", publicConcept: "حلقات التكرار" }).code, /for \(let/);
  const csharp = teachingFact({ track: "csharp", publicConcept: "حلقات التكرار" });
  assert.equal(runProgram(csharp.code).output.trim(), "0\n1\n2");
  assert.match(teachingFact({ track: "html", publicConcept: "حقول الإدخال" }).code, /<input/);
  assert.match(teachingFact({ track: "css", publicConcept: "CSS Grid" }).code, /grid-template-columns/);
  assert.match(teachingFact({ track: "database", publicConcept: "JOIN" }).code, /JOIN Departments/);
  assert.match(teachingFact({ track: "angular", publicConcept: "Angular Signals" }).code, /computed/);
  assert.match(teachingFact({ track: "angular", publicConcept: "Angular CLI" }).code, /npm run build/);
});

test("advanced unlisted concepts keep authored context without inventing a runtime result", () => {
  const context = { track: "js", publicConcept: "الرفع البرمجي", lessonFact: "التعريفات تعامل قبل التنفيذ حسب نوعها.", whyUse: "التفريق بين طرق التعريف" };
  const option = teachingFact(context, "var x = 1;\nconsole.log(x);");
  assert.match(option.english, /التعريفات تعامل/);
  assert.match(option.summary || option.direct, /الرفع البرمجي/);
  assert.equal(option.exampleCaption, "تجربة صغيرة على نفس الفكرة");
  assert.equal(option.code, "var x = 2;");
  assert.match(option.result, /توقّع/);
});

test("unusable Arabic generation falls back instead of repeating copied or unrelated prose", () => {
  const option = buildBenefitOptions(js, submitted)[0];
  const good = "يحدد المتغير قيمة يمكن الرجوع إليها، ثم يعرض أمر الطباعة تلك القيمة عند التنفيذ.";
  assert.equal(usableArabicNarration(good, option), true);
  assert.equal(usableArabicNarration(good, option, [good, js.explanation]), false);
  assert.equal(usableArabicNarration("This variable stores a value for later use.", option), false);
  assert.equal(usableArabicNarration("تتغير البيانات عندما يضغط الزائر على الزر في شاشة الموقع.", option), false);
  assert.equal(usableArabicNarration(good + " <p>", option), false);
  assert.equal(usableArabicNarration("قيمة قيمة قيمة قيمة قيمة قيمة قيمة قيمة قيمة.", option), false);
  assert.equal(usableArabicNarration(undefined, option), false);
});

test("explicit hints are contextual and never insert the supplied solution", () => {
  const context = { ...js, activity: "edit", task: "غيّر النص الذي يظهر عند التشغيل.", solution: 'const message = "secret-solution";' };
  const hints = hintOptions(context, submitted, 2);
  assert.equal(hints.length, 3);
  assert.ok(hints.some(([, hint]) => hint.includes("القيمة والناتج")));
  assert.ok(hints.some(([, hint]) => hint.includes(context.task)));
  assert.ok(!JSON.stringify(hints).includes("secret-solution"));
});

test("weekly journal stores timestamps and native evidence, not code or model messages", () => {
  const storage = createStorage();
  let clock = now - 2 * day;
  const journal = createWeeklyJournal({ storage, clock: () => clock });
  journal.record("default", work("edit-1"), "attempt", { passed: false, errorType: "output", submission: "privateDraft", hint: "privateModelText" });
  clock += 2_000;
  journal.record("default", work("edit-1"), "attempt", { passed: true });
  journal.record("default", work("edit-2"), "hint", { stage: 2 });
  journal.record("default", work("predict"), "prediction", { passed: true });
  journal.record("learner-alice", work("other"), "attempt", { passed: true });
  const reloaded = createWeeklyJournal({ storage, clock: () => now });
  const summary = reloaded.summary("default");
  assert.equal(summary.tasks, 1);
  assert.equal(summary.attempts, 2);
  assert.equal(summary.passedTasks, 1);
  assert.equal(summary.recovered, 1);
  assert.equal(summary.firstPass, 0);
  assert.equal(summary.hints, 1);
  assert.equal(summary.correctPredictions, 1);
  assert.equal(reloaded.summary("learner-alice").tasks, 1);
  assert.equal(reloaded.summary("learner-bob").tasks, 0);
  assert.doesNotMatch([...storage.values.values()].join(""), /privateDraft|privateModelText|submission/);
});

test("rolling seven days exclude old and future records and deduplicate one run", () => {
  const storage = createStorage();
  let clock = now - 8 * day;
  const journal = createWeeklyJournal({ storage, clock: () => clock });
  journal.record("default", work("old"), "attempt", { passed: true });
  clock = now - day;
  journal.record("default", work("new"), "attempt", { passed: false, errorType: "syntax" });
  assert.equal(journal.record("default", work("new"), "attempt", { passed: false, errorType: "syntax" }), false);
  clock += 1200;
  journal.record("default", work("new"), "attempt", { passed: true });
  clock = now + day;
  journal.record("default", work("future"), "attempt", { passed: true });
  clock = now;
  assert.equal(journal.summary("default").attempts, 2);
  assert.equal(journal.summary("default").tasks, 1);
});

test("insufficient evidence and repeat clicks on one exercise do not become a diagnosed weakness", () => {
  const records = Array.from({ length: 12 }, (_, index) => ev("same", false, "syntax", now - 20_000 + index * 1_000));
  records.push(ev("other", false, "limit", now - 3_000), ev("blank", false, "empty", now - 2_000));
  const summary = summarizeWeek(records, now);
  assert.equal(summary.enough, false);
  assert.equal(summary.repeatedWeakness, false);
  assert.match(summary.weakness, /غير كافية/);
});

test("repeated observed errors on separate steps select the right skill and a five-minute intervention", () => {
  const summary = summarizeWeek([
    ev("step1", false, "name", now - 9000), ev("step1", true, null, now - 8000),
    ev("step2", false, "scope", now - 7000), ev("step3", true, null, now - 6000),
    ev("step4", true, null, now - 5000)
  ], now);
  assert.equal(summary.repeatedWeakness, true);
  assert.equal(summary.focus.family, "scope");
  assert.equal(summary.focus.lessonIndex, 0);
  assert.equal(summary.recovered, 1);
  assert.equal(summary.firstPass, 2);
  assert.match(summary.weakness, /خطوات مختلفة/);
  const plans = weeklyPlanOptions(summary);
  assert.equal(plans.length, 3);
  assert.ok(plans.every(plan => plan.minutes === 5));
  assert.deepEqual(plans.map(plan=>plan.id),["scope-trace","scope-boxes","scope-check"]);
  assert.match(plans[0].instruction, /تعريفه/);
});

test("missing and corrupt storage do not invent a historical week", () => {
  const storage = createStorage();
  storage.setItem("learnstep-weekly-v1:default", "not-json");
  const journal = createWeeklyJournal({ storage, clock: () => now });
  assert.equal(journal.summary("default").focus, null);
  assert.equal(journal.summary("default").attempts, 0);
});

// These lightweight DOM and worker doubles exercise the real orchestration
// without downloading model weights. The browser suite covers the native UI.
class Element extends EventTarget {
  constructor(tag) { super(); this.tagName = tag; this.children = []; this.attributes = new Map(); this.hidden = false; this._text = ""; }
  get textContent() { return this._text + this.children.map(child => child.textContent).join(""); }
  set textContent(value) { this._text = String(value ?? ""); this.children = []; }
  append(...children) { this.children.push(...children); }
  replaceChildren(...children) { this._text = ""; this.children = children; }
  setAttribute(key, value) { this.attributes.set(key, String(value)); }
  find(predicate) { return predicate(this) ? this : this.children.map(child => child.find(predicate)).find(Boolean); }
}
const workerMessages = [];
class FakeWorker {
  postMessage(data) {
    workerMessages.push(data);
    if (data.cancel !== undefined) {
      if (this.narration?.id === data.cancel) {
        clearTimeout(this.narration.timer);
        const { id, choice } = this.narration;
        this.narration = null;
        queueMicrotask(() => this.onmessage({ data: { id, choice } }));
      }
      return;
    }
    const { id, assessment, compose } = data;
    if (!assessment) return queueMicrotask(() => this.onmessage({ data: { id, choice: null } }));
    const choice = 1;
    if (compose) {
      queueMicrotask(() => this.onmessage({ data: { id, choice, partial: true } }));
      this.narration = { id, choice, timer: setTimeout(() => {
        this.narration = null;
        this.onmessage({ data: { id, choice, text: "Not Arabic" } });
      }, 15) };
    } else queueMicrotask(() => this.onmessage({ data: { id, choice } }));
  }
  terminate() { if (this.narration) clearTimeout(this.narration.timer); }
}
const until = async predicate => {
  for (let i = 0; i < 100; i++) {
    if (predicate()) return;
    await new Promise(resolve => setTimeout(resolve, 5));
  }
  assert.fail("timed out waiting for local teaching UI");
};

test("local worker powers benefit, additional clarification and weekly workout without touching progression", async () => {
  const storage = createStorage();
  globalThis.localStorage = storage;
  const weekly = new Element("section"), progress = new Element("section");
  progress.hidden = true;
  globalThis.document = { getElementById: id => ({ weeklyCoach: weekly, progress }[id] || null), readyState: "complete",
    createElement: tag => new Element(tag), createTextNode: text => { const node = new Element("text"); node.textContent = text; return node; } };
  globalThis.window = new EventTarget();
  let learner = "default";
  window.LearnerProfiles = { active: () => ({ id: learner }) };
  globalThis.Worker = FakeWorker;
  const { localTutor } = await import("../local-tutor.js");
  const { showBenefit, clearBenefit, renderWeekly, weeklyJournal } = await import("../local-teaching-ui.js");
  try {
    assert.equal(await localTutor.enable(), true);
    const box = new Element("section");
    showBenefit("web", box, js, { submission: submitted });
    assert.equal(box.hidden, false);
    assert.match(box.textContent, /message/);
    await until(() => box.textContent.includes("شرح اختار أسلوبه النموذج المحلي · مثال تعليمي متحقق"));
    assert.doesNotMatch(box.textContent, /Not Arabic/);
    const first = workerMessages.find(message => message.assessment?.purpose === "explain");
    assert.equal(first.compose, true);
    assert.match(first.assessment.excerpt, /console.log/);
    const button = box.find(node => node.tagName === "button" && node.textContent === "توضيح أكثر");
    assert.ok(button);
    button.onclick();
    assert.match(box.textContent, /جرّب الآن/);
    await until(() => workerMessages.some(message => message.assessment?.purpose === "detail"));
    clearBenefit("web");
    assert.equal(box.hidden, true);
    assert.equal(box.textContent, "");
    // A real manual hint preempts an optional wording pass.
    assert.equal(await localTutor.assess({ purpose: "hint", options: ["one", "two", "three"] }), 1);
    assert.equal(box.textContent, "");
    for (const step of ["one", "two", "three"]) weeklyJournal.record(learner, work(step), "attempt", { passed: step === "three", errorType: "scope" });
    progress.hidden = false;
    renderWeekly();
    await until(() => weekly.textContent.includes("النموذج المحلي اختار التدريب وفق سجلّك الفعلي"));
    assert.match(weekly.textContent, /تدريبك آخر ٧ أيام/);
    assert.match(weekly.textContent, /خطوات مختلفة/);
    const analysis = workerMessages.find(message => message.assessment?.purpose === "weekly");
    assert.equal(analysis.assessment.evidence.distinctTasks, 3);
    assert.equal(analysis.assessment.excerpt, "");
    learner = "learner-another";
    renderWeekly();
    assert.match(weekly.textContent, /ابدأ بمحاولة/);
  } finally { localTutor.disable(); }
});

test("local tutor failed state keeps turn-off control visible and persists off across reloads while allowing retry", async () => {
  const storage = createStorage();
  storage.setItem("learnstep-local-tutor", "on");
  globalThis.localStorage = storage;

  const makeDomEl = tag => {
    const el = new Element(tag);
    el.dataset = {};
    el.title = "";
    el.showModal = () => {};
    el.focus = () => {};
    el.removeAttribute = key => el.attributes.delete(key);
    el.click = () => el.dispatchEvent(new Event("click"));
    return el;
  };
  const dom = {
    localTutorToggle: makeDomEl("button"),
    localTutorDialog: makeDomEl("dialog"),
    localTutorStatus: makeDomEl("p"),
    localTutorAction: makeDomEl("button"),
    localTutorActionLabel: makeDomEl("span"),
    localTutorDeactivate: makeDomEl("button"),
    localTutorRingText: makeDomEl("textPath"),
    localTutorPercentage: makeDomEl("span"),
    localTutorDownload: makeDomEl("progress"),
    localTutorTitle: makeDomEl("h2")
  };
  globalThis.document = {
    documentElement: { lang: "ar", dir: "rtl" },
    getElementById: id => dom[id] || null,
    readyState: "complete",
    createElement: tag => new Element(tag),
    createTextNode: text => { const node = new Element("text"); node.textContent = text; return node; }
  };
  globalThis.window = new EventTarget();
  globalThis.Worker = class FailingWorker {
    constructor() {
      queueMicrotask(() => this.onerror?.({ preventDefault() {} }));
    }
    postMessage() {}
    terminate() {}
  };

  const { localTutor } = await import("../local-tutor.js?failed_test=1");
  let reloaded;
  try {
    assert.equal(await localTutor.enable(), false);
    assert.equal(localTutor.state, "failed");
    assert.equal(dom.localTutorDeactivate.hidden, false);
    assert.equal(storage.getItem("learnstep-local-tutor"), "on");

    dom.localTutorDeactivate.click();
    assert.equal(localTutor.enabled, false);
    assert.equal(localTutor.state, "off");
    assert.equal(dom.localTutorDeactivate.hidden, true);
    assert.equal(storage.getItem("learnstep-local-tutor"), "off");
    assert.equal(dom.localTutorActionLabel.textContent, "حمّل النموذج المحلي");

    ({ localTutor: reloaded } = await import("../local-tutor.js?failed_test=2"));
    assert.equal(reloaded.enabled, false);
    assert.equal(reloaded.state, "off");

    // Re-enabling after failure and clicking Retry when Worker recovers works cleanly.
    assert.equal(await localTutor.enable(), false);
    assert.equal(localTutor.state, "failed");
    globalThis.Worker = FakeWorker;
    dom.localTutorAction.click();
    await until(() => localTutor.state === "ready");
    assert.equal(localTutor.enabled, true);
  } finally {
    localTutor.disable();
    reloaded?.disable();
  }
});
