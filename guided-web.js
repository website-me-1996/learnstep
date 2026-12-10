import "./guided-web.css";
import { buildPhases, buildSteps } from "./guided-web-steps.js";
import { buildFiles, checkBuildAnswer, classifyGuidedError, guidedJournalContext, makeBuildPage, maxInputLength, restoreBuildAnswers } from "./guided-web-engine.js";
import { activeLearner, renderWeekly, weeklyJournal } from "./local-teaching-ui.js";
import { celebrateCorrect } from "./learner-rewards.js";
import { uiNumber, uiText } from "./site-preferences.js";

const labels = {
  title: ["ابنِ صفحة من الصفر", "Build a page from scratch"],
  subtitle: ["دعوة لورشة، من رسم ترتيبها لحد أول نقرة.", "Build a workshop invitation, from its layout to the first click."],
  before: ["قبل", "Before"],
  after: ["بعد", "After"],
  sketchTitle: ["عنوان الورشة", "Workshop title"],
  sketchTime: ["الميعاد", "Time"],
  sketchButton: ["زر التفاصيل", "Details button"],
  check: ["شغّل الخطوة", "Run this step"],
  hint: ["تلميح", "Hint"],
  solution: ["شوف الحل", "View solution"],
  back: ["الخطوة السابقة", "Previous step"],
  download: ["نزّل صفحتك", "Download your page"]
};
const fileNames = { html: "index.html", css: "style.css", js: "script.js" };
const messageType = "learnstep-guided-preview";
const localized = pair => uiText(...pair);

function readBuild(key) {
  try { return JSON.parse(localStorage.getItem(key) || "null"); } catch { return null; }
}

function restoreBuild(saved) {
  const answers = restoreBuildAnswers(saved?.answers);
  const cursor = Number.isInteger(saved?.cursor) ? Math.max(0, Math.min(saved.cursor, answers.length)) : answers.length;
  const pending = buildSteps[answers.length];
  const draft = pending && saved?.pending === pending.id && typeof saved.draft === "string" ? saved.draft.slice(0, maxInputLength) : null;
  const decision = pending?.decision && saved?.decision === pending.id ? pending.id : null;
  return { answers, cursor, draft, decision };
}

function monitorPreview(id) {
  function observeCard(type, revision) {
    const card = document.querySelector(".invite");
    const message = document.getElementById("details-message");
    let interacted = false;
    function measure() {
      const box = card.getBoundingClientRect();
      const container = document.body.getBoundingClientRect();
      const style = getComputedStyle(card);
      parent.postMessage({
        type, id: revision, interacted,
        height: Math.ceil(container.height + container.top * 2),
        width: Math.round(box.width), available: Math.round(container.width),
        left: Math.round(box.left - container.left), right: Math.round(container.right - box.right),
        padding: parseFloat(style.paddingInlineStart), sizing: style.boxSizing
      }, "*");
    }
    document.getElementById("details-button")?.addEventListener("click", event => {
      if (event.isTrusted && message?.textContent.trim()) interacted = true;
      measure();
    });
    const resize = new ResizeObserver(measure);
    resize.observe(document.body);
    resize.observe(card);
    measure();
  }
  return "(" + observeCard.toString() + ")(" + JSON.stringify(messageType) + ", " + id + ");";
}

function installGuidedWeb() {
  const byId = name => document.getElementById("guided" + name);
  const view = document.getElementById("build-page");
  const frame = byId("Preview");
  const status = byId("Status");
  const code = byId("Code");
  const next = byId("Next");
  const form = byId("Form");
  const phases = byId("Phases");
  const file = byId("File");
  const filePicker = byId("Files");
  const compareButtons = Array.from(byId("Compare").querySelectorAll("button"));
  const key = "learnstep-guided-build-v1:" + (window.LearnerProfiles?.active().id || "default");
  const state = restoreBuild(readBuild(key));
  const language = uiText("ar", "en");
  const pageTitle = uiText("دعوة لورشة", "Workshop invitation");
  let compare = "after";
  let activeFile = "html";
  let previewId = 0;
  let previewSource = "";

  for (const element of document.querySelectorAll("[data-guided-label]")) {
    element.textContent = localized(labels[element.dataset.guidedLabel]);
  }
  frame.title = uiText("معاينة الصفحة", "Page preview");
  phases.setAttribute("aria-label", uiText("مراحل بناء الصفحة", "Page building stages"));
  byId("Compare").setAttribute("role", "group");
  byId("Compare").setAttribute("aria-label", uiText("مقارنة التنسيق قبل وبعد", "Compare styling before and after"));

  function save() {
    try {
      // An open review tab must not replace a later checkpoint from another tab.
      const stored = readBuild(key);
      if (stored?.answers?.length > state.answers.length) {
        const restored = restoreBuild(stored);
        if (restored.answers.length > state.answers.length) {
          Object.assign(state, restored);
          return true;
        }
      }
      localStorage.setItem(key, JSON.stringify({ ...state, pending: buildSteps[state.answers.length]?.id }));
    } catch {}
    return false;
  }

  function feedback(text, kind = "") {
    status.textContent = text;
    status.dataset.kind = kind;
  }

  function recordGuided(kind, step, data, isDecision = false) {
    if (!step) return;
    const context = guidedJournalContext(step, localized(step.title), isDecision);
    if (weeklyJournal.record(activeLearner(), context, kind, data)) {
      window.dispatchEvent(new Event("steplearn:progress-saved"));
    }
    renderWeekly();
  }

  function renderFiles(files, step) {
    const phaseFile = step?.phase || activeFile;
    const content = files[phaseFile];
    file.hidden = !content;
    if (!content) return;
    const filename = fileNames[phaseFile];
    byId("FileLabel").textContent = uiText("شوف الكود في " + filename, "View " + filename);
    byId("FileCode").textContent = content;
    filePicker.hidden = !!step;
    for (const button of filePicker.children) {
      button.setAttribute("aria-pressed", String(button.dataset.file === phaseFile));
    }
  }

  function renderOutput(step, passed) {
    const canCompare = step?.kind === "css" && passed;
    byId("Compare").hidden = !canCompare;
    for (const button of compareButtons) {
      button.setAttribute("aria-pressed", String(button.dataset.guidedCompare === compare));
    }
    const end = canCompare && compare === "before" ? state.cursor : state.cursor + 1;
    const files = buildFiles(state.answers.slice(0, end));
    renderFiles(files, step);
    const sketch = !files.html || step?.id === "container";
    byId("Sketch").hidden = !sketch;
    frame.hidden = sketch;
    frame.classList.toggle("guided-narrow-preview", step?.id === "adjust");
    byId("OutputTitle").textContent = sketch
      ? uiText("خريطة الصفحة", "Page diagram")
      : step?.phase === "html"
        ? uiText("عرض المتصفح قبل التنسيق", "Default browser view")
        : uiText("معاينة صفحتك", "Your page preview");
    if (sketch) {
      previewSource = "";
      byId("Measure").hidden = true;
      return;
    }
    const source = JSON.stringify([step?.id, compare, files]);
    if (source === previewSource) return;
    previewSource = source;
    byId("Measure").hidden = true;
    // The outline points to the editing target without entering the learner's code.
    const outline = step?.phase === "css" && step.id !== "background"
      ? ".invite { outline: 1px dashed #2a684d; }"
      : "";
    frame.srcdoc = makeBuildPage(files, { lang: language, title: pageTitle, previewScript: monitorPreview(++previewId), previewStyles: outline });
  }

  function choose(index) {
    const step = buildSteps[state.cursor];
    if (!step || state.cursor !== state.answers.length) return;
    if (index !== (step.decision?.correct ?? 0)) {
      recordGuided("attempt", step, { passed: false, errorType: "concept" }, Boolean(step.decision));
      const options = byId("Options");
      for (const button of options.children) button.classList.toggle("guided-option-retry", button === options.children[index]);
      feedback(localized(step.decision?.retry || step.retry), "retry");
      return;
    }
    if (step.kind === "choice") return accept(true);
    recordGuided("attempt", step, { passed: true }, true);
    state.decision = step.id;
    save();
    render();
    if (!form.hidden) code.focus();
  }

  function render() {
    const step = buildSteps[state.cursor];
    const passed = state.cursor < state.answers.length;
    const needsChoice = step && !passed && (step.kind === "choice" || (step.decision && state.decision !== step.id));
    const editsCode = step && !passed && !needsChoice && (step.kind === "html" || step.kind === "css" || step.kind === "js");
    const activePhase = step?.phase;
    const phaseIds = Object.keys(buildPhases);
    phases.replaceChildren(...phaseIds.map((id, index) => {
      const item = document.createElement("li");
      item.textContent = localized(buildPhases[id]);
      if (activePhase === id) item.setAttribute("aria-current", "step");
      if (!step || index < phaseIds.indexOf(activePhase)) item.classList.add("guided-phase-done");
      return item;
    }));
    byId("Count").textContent = step
      ? uiText("خطوة " + uiNumber(state.cursor + 1) + " من " + uiNumber(buildSteps.length), "Step " + (state.cursor + 1) + " of " + buildSteps.length)
      : uiText("اكتمل البناء", "Build complete");
    byId("StepTitle").textContent = step ? localized(step.title) : uiText("صفحة الدعوة جاهزة", "Your invitation is ready");
    byId("Task").textContent = step ? localized(step.task)
      : uiText("نزّل الملف وافتحه في المتصفح. العنوان والتنسيق وزر التفاصيل جوّه نفس الصفحة.", "Download the file and open it in a browser. The heading, styles, and details button are all in the page.");
    byId("Decision").hidden = !needsChoice;
    if (needsChoice) {
      byId("Question").textContent = step.decision ? localized(step.decision.prompt) : uiText("اختار ترتيب العناصر", "Choose the order");
      byId("Options").replaceChildren(...(step.choices || step.decision.options).map((option, index) => {
        const button = document.createElement("button");
        button.type = "button";
        button.textContent = localized(option);
        button.addEventListener("click", () => choose(index));
        return button;
      }));
    }
    form.hidden = !editsCode;
    if (editsCode) {
      byId("CodeLabel").textContent = step.edit ? localized(step.edit) : uiText("اكتب كود الخطوة هنا", "Write the code for this step");
      byId("CodeContext").hidden = step.kind !== "css";
      byId("CodeClose").hidden = step.kind !== "css";
      code.value = state.draft ?? step.starter ?? "";
    }
    const hint = byId("Hint");
    const solution = byId("Solution");
    hint.open = false;
    solution.open = false;
    const hintCopy = needsChoice ? step.decision?.retry || step.retry : step?.kind === "preview" && !passed ? step.task : editsCode ? step.hint : null;
    hint.hidden = !hintCopy;
    byId("HintCopy").textContent = hintCopy ? localized(hintCopy) : "";
    const example = needsChoice ? step.choices?.[0] || step.decision?.options[step.decision.correct]
      : editsCode ? step.example : null;
    const practicePadding = step?.id === "adjust" && editsCode
      ? parseFloat(state.answers[buildSteps.findIndex(item => item.id === "padding")]?.split(":")[1]) : NaN;
    const source = example ? localized(example) : Number.isFinite(practicePadding) ? "padding: " + Math.max(8, practicePadding - 2) + "px;" : "";
    solution.hidden = !source;
    byId("Example").hidden = !source;
    byId("Example").textContent = source;
    byId("Back").hidden = state.cursor === 0;
    next.hidden = !step || !passed;
    next.textContent = step?.kind === "preview"
      ? uiText("شوف صفحتك", "View your page")
      : uiText("الخطوة التالية", "Next step");
    byId("Download").hidden = !!step;
    feedback(step && passed ? localized(step.done) : "", passed ? "success" : "");
    renderOutput(step, passed);
  }

  function accept(answer) {
    const step = buildSteps[state.cursor];
    if (!step || state.cursor !== state.answers.length) return;
    state.answers.push(answer);
    state.draft = state.decision = null;
    compare = "after";
    save();
    recordGuided("attempt", step, { passed: true });
    render();
    if (step.kind === "preview") {
      celebrateCorrect({ track: "js", lessonId: "guided-invitation", stepId: "try" }, "attempt");
    }
    const destination = step.kind === "css" ? compareButtons[1] : next;
    if (!destination.hidden) destination.focus({ preventScroll: true });
  }

  function move(offset) {
    state.cursor = Math.max(0, Math.min(state.answers.length, state.cursor + offset));
    compare = "after";
    file.open = false;
    save();
    render();
    byId("StepTitle").focus();
  }

  form.addEventListener("submit", event => {
    event.preventDefault();
    const step = buildSteps[state.cursor];
    if (!step || form.hidden || state.cursor !== state.answers.length) return;
    const result = checkBuildAnswer(step, code.value, state.answers);
    if (result.error) {
      recordGuided("attempt", step, { passed: false, errorType: classifyGuidedError(step, result.error, code.value) });
      feedback(localized(result.error), "retry");
    } else accept(result.code);
  });
  byId("Hint").addEventListener("toggle", () => {
    if (byId("Hint").open && !byId("Hint").hidden) recordGuided("hint", buildSteps[state.cursor], { stage: 1 });
  });
  code.addEventListener("input", () => {
    state.draft = code.value;
    if (status.dataset.kind === "retry") feedback("");
    if (save()) render();
  });
  byId("Back").addEventListener("click", () => move(-1));
  next.addEventListener("click", () => move(1));
  for (const button of compareButtons) button.addEventListener("click", () => {
    compare = button.dataset.guidedCompare;
    renderOutput(buildSteps[state.cursor], state.cursor < state.answers.length);
  });
  for (const [id, name] of Object.entries(fileNames)) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = name;
    button.dataset.file = id;
    button.addEventListener("click", () => {
      activeFile = id;
      renderFiles(buildFiles(state.answers), null);
    });
    filePicker.append(button);
  }
  byId("Download").addEventListener("click", () => {
    if (state.answers.length !== buildSteps.length) return;
    const html = makeBuildPage(buildFiles(state.answers), { lang: language, title: pageTitle });
    const anchor = document.createElement("a");
    const url = URL.createObjectURL(new Blob([html], { type: "text/html;charset=utf-8" }));
    anchor.href = url;
    anchor.download = "learn-step-invitation.html";
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  });

  window.addEventListener("message", event => {
    const data = event.data;
    if (view.hidden || frame.hidden || event.source !== frame.contentWindow || data?.type !== messageType || data.id !== previewId) return;
    if (Number.isFinite(data.height)) frame.style.height = Math.max(128, Math.min(360, data.height + 10)) + "px";
    const step = buildSteps[state.cursor];
    if (step?.kind === "preview" && data.interacted) accept(true);
    if (step?.phase !== "css") return;
    const measure = byId("Measure");
    const pixels = value => uiNumber(value) + " px";
    let description;
    if (step.id === "width") {
      description = uiText("عرض البطاقة " + pixels(data.width) + " من " + pixels(data.available),
        "Card width " + pixels(data.width) + " of " + pixels(data.available));
    } else if (step.id === "center") {
      description = uiText("الفراغ على اليمين " + pixels(data.right) + " · اليسار " + pixels(data.left),
        "Left space " + pixels(data.left) + " · Right space " + pixels(data.right));
    } else if (step.id === "sizing") {
      description = uiText("حساب العرض بـ " + data.sizing, "Width uses " + data.sizing);
    } else if (step.id === "padding" || step.id === "adjust") {
      description = uiText("المسافة جوّه الحافة " + pixels(data.padding), "Space inside the edge " + pixels(data.padding));
    }
    if (measure.textContent !== (description || "")) measure.textContent = description || "";
    measure.hidden = !description;
  });

  window.addEventListener("steplearn:viewchange", event => {
    if (event.detail.view === "build-page") render();
  });
  if (!view.hidden) render();
}

if (document.readyState === "complete") installGuidedWeb();
else document.addEventListener("DOMContentLoaded", installGuidedWeb, { once: true });
