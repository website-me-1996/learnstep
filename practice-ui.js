import "./practice.css";
import { practiceLabs, practiceLevels, practiceRoute, practiceTopics, practiceTracks } from "./practice-catalog.js";
import { buildSteps } from "./guided-web-steps.js";
import { restoreBuildAnswers } from "./guided-web-engine.js";
import { checkPracticeStep, checkWebSnippet, expandPracticeTemplate, practiceInputLimit, practiceStarter } from "./practice-check.js";
import { createPracticeRunners } from "./practice-runners.js";
import { practiceConsole, practiceFrameSource, practicePreviewMessage, practiceSketch, practiceTable } from "./practice-output.js";
import { uiNumber, uiText } from "./site-preferences.js";
import { celebrateCorrect } from "./learner-rewards.js";
import { siteIcon } from "./site-icons.js";

const labels = {
  title: ["التطبيق العملي", "Practical exercises"],
  nav: ["تطبيق", "Practice"],
  intro: ["اختار تمرين قصير وطبّق فكرة من الدروس خطوة بخطوة.", "Choose a short exercise and put a lesson idea into practice, one step at a time."],
  lesson: ["طبّق اللي اتعلمته", "Put this into practice"],
  course: ["تمارين الويب وAngular وSQL وC# خطوة بخطوة.", "Step-by-step exercises in web development, Angular, SQL, and C#."],
  exercises: ["التمارين", "Exercises"],
  webExercises: ["تمارين الويب", "Web exercises"],
  before: ["قبل", "Before"],
  after: ["بعد", "After"],
  data: ["جداول التمرين", "Practice tables"],
  run: ["شغّل الخطوة", "Run this step"],
  check: ["تحقّق من الكود", "Check the code"],
  stop: ["أوقف التشغيل", "Stop running"],
  hint: ["تلميح", "Hint"],
  detailHint: ["تلميح أوضح", "More specific hint"],
  solution: ["شوف الحل", "View solution"],
  level: ["المستوى", "Level"],
  topic: ["الموضوع", "Topic"],
  context: ["شوف الكود حوالين خطوتك", "View the code around this step"],
  diagnostics: ["رسالة المشغّل", "Runner message"],
  back: ["الخطوة السابقة", "Previous step"]
};
const localized = pair => uiText(...pair);
const codeKinds = new Set(["html", "css", "js", "angular", "sql", "csharp"]);
const languageNames = { html: "HTML", css: "CSS", js: "JavaScript", angular: "Angular", sql: "SQL", csharp: "C#" };
const detailHints = {
  html: ["الخصائص جوّه وسم الفتح، والنص بين وسم الفتح والقفل.", "Place attributes in the opening tag and text between the opening and closing tags."],
  css: ["اكتب اسم الخاصية، نقطتين، والقيمة بوحدتها لو محتاجاها.", "Write the property, a colon, and the value with its unit if needed."],
  js: ["حدّد العنصر أو المتغيّر المطلوب من الكود المحيط.", "Find the relevant element or variable in the surrounding code."],
  angular: ["راجع اسم الحقل أو الدالة في الكود المحيط.", "Check the field or function name in the surrounding code."],
  sql: ["ارجع لجدول البيانات وحدّد العمود اللي الشرط أو الحساب هيشتغل عليه.", "Find the column the condition or calculation uses in the starting data."],
  csharp: ["تتبّع مدخل التجربة وخطوة واحدة من الكود عشان تعرف إيه اللي يتغيّر.", "Trace the sample input through one step to see what changes."]
};
const successCopy = {
  choice: ["اختيارك جاهز للخطوة الجاية.", "Use your decision in the next step."],
  html: ["الجزء اللي كتبته ظهر في المعاينة.", "The part you wrote is in the preview."],
  css: ["بدّل بين قبل وبعد وشوف أثر السطر اللي كتبته.", "Switch between Before and After to see what that line changed."],
  js: ["سطر التفاعل اتضاف لنفس الصفحة.", "Your interaction was added to the same page."],
  angular: ["جزء الكود حقّق المطلوب.", "Your snippet satisfies the task."],
  sql: ["الاستعلام رجّع النتيجة المطلوبة. قارن الصفوف قبل وبعد.", "The statement produced the requested result. Compare the rows before and after."],
  csharp: ["الكود اتنفّذ وطلع النتيجة المطلوبة بمدخلات مختلفة.", "The program produced the expected result for different inputs."],
  interact: ["المعاينة استجابت للضغط زي ما خطّطت.", "The preview responded to your click as planned."]
};

function readJson(key) {
  try { return JSON.parse(localStorage.getItem(key) || "null"); } catch { return null; }
}

function restoreResult(candidate) {
  if (typeof candidate?.text === "string") return { text: candidate.text.slice(0, 4000) };
  if (!Array.isArray(candidate?.columns) || !Array.isArray(candidate?.rows)) return null;
  const columns = candidate.columns.slice(0, 12).map(column => String(column).slice(0, 80));
  const rows = candidate.rows.slice(0, 80).filter(Array.isArray).map(row => row.slice(0, columns.length).map(value => {
    if (value === null || typeof value === "number") return value;
    return typeof value === "string" ? value.slice(0, 240) : "";
  }));
  return { columns, rows };
}

function restoreCheckpoint(lab, saved) {
  const answers = [];
  for (const step of lab.steps) {
    const item = saved?.answers?.[answers.length];
    const hasCode = codeKinds.has(step.kind);
    if (item?.id !== step.id || (hasCode && (typeof item.code !== "string" || !item.code || item.code.length > practiceInputLimit))) break;
    const code = hasCode && (lab.web || step.kind === "angular") ? checkWebSnippet(step, item.code).code : hasCode ? item.code : null;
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

function installPractice() {
  const $ = id => document.getElementById("practice" + id);
  const labView = document.getElementById("practice-lab");
  const frame = $("Frame");
  const code = $("Code");
  const profile = window.LearnerProfiles?.active().id || "default";
  const prefix = "learnstep-practice-v1:" + profile + ":";
  const invitationKey = "learnstep-guided-build-v1:" + profile;
  const compareButtons = Array.from($("Compare").querySelectorAll("button"));
  const lessonLink = document.getElementById("lessonPracticeLink");
  const practiceNav = document.querySelector('[data-nav-view="practice"]');
  const tabs = $("Tracks");
  const levelFilter = $("Level");
  const topicFilter = $("Topic");
  let catalogTrack = "web";
  let lab;
  let checkpoint;
  let attempt;
  let job;
  let compare = "after";
  let previewId = 0;
  let previewContents = "";

  const runners = createPracticeRunners(message => {
    if (!job) return;
    const percent = /(\d+)[٪%]/.exec(message)?.[1];
    feedback(percent ? uiText("تحميل .NET " + percent + "٪", "Loading .NET " + percent + "%") :
      uiText("جاري تجهيز مترجم .NET وتشغيل الخطوة…", "Preparing the .NET compiler and running the step…"));
  });

  for (const element of document.querySelectorAll("[data-practice-ui]")) {
    element.textContent = localized(labels[element.dataset.practiceUi]);
  }
  practiceNav.title = localized(labels.title);
  tabs.setAttribute("aria-label", uiText("مسارات التطبيق", "Practice tracks"));
  $("Compare").setAttribute("aria-label", uiText("قارن النتيجة قبل وبعد", "Compare before and after"));
  frame.title = uiText("معاينة التطبيق", "Practice preview");

  function labStatus(item) {
    if (item.href) {
      const saved = readJson(invitationKey);
      const count = restoreBuildAnswers(saved?.answers).length;
      return { done: count === buildSteps.length, started: count > 0 || !!saved?.draft };
    }
    const saved = restoreCheckpoint(item, readJson(prefix + item.id));
    return { done: saved.answers.length === item.steps.length, started: saved.answers.length > 0 || !!saved.draft };
  }

  function renderCatalog(track) {
    const nextTrack = Object.hasOwn(practiceTracks, track) ? track : "web";
    const topic = nextTrack === catalogTrack ? topicFilter.value : "";
    const level = nextTrack === catalogTrack ? levelFilter.value : "";
    catalogTrack = nextTrack;
    tabs.replaceChildren(...Object.entries(practiceTracks).map(([id, metadata]) => {
      const link = document.createElement("a");
      link.href = "#practice/" + id;
      link.append(siteIcon(metadata.icon), document.createTextNode(localized(metadata.name)));
      if (id === catalogTrack) link.setAttribute("aria-current", "page");
      return link;
    }));
    $("TrackTitle").textContent = localized(practiceTracks[catalogTrack].name);
    const topics = Object.fromEntries(practiceLabs.filter(item => item.track === catalogTrack)
      .map(item => [item.topic, practiceTopics[item.topic]]));
    setOptions(levelFilter, practiceLevels, uiText("كل المستويات", "All levels"), level);
    setOptions(topicFilter, topics, uiText("كل الموضوعات", "All topics"), topic);
    renderCards();
  }

  function setOptions(select, values, allLabel, selected) {
    select.replaceChildren(new Option(allLabel, ""), ...Object.entries(values).map(([value, label]) =>
      new Option(localized(label), value)));
    select.value = Object.hasOwn(values, selected) ? selected : "";
  }

  function renderCards() {
    const items = practiceLabs.filter(item => item.track === catalogTrack);
    const cards = [];
    let done = 0;
    for (const item of items) {
      const status = labStatus(item);
      if (status.done) done++;
      if (!matchesFilters(item)) continue;
      const row = document.createElement("li");
      const link = document.createElement("a");
      link.href = practiceRoute(item);
      link.className = "practice-card";
      const main = document.createElement("span");
      const title = document.createElement("strong");
      const goal = document.createElement("small");
      const meta = document.createElement("small");
      title.textContent = localized(item.title);
      goal.textContent = localized(item.goal);
      meta.textContent = localized(practiceTopics[item.topic]) + " · " + localized(practiceLevels[item.level]);
      main.append(title, goal, meta);
      const state = document.createElement("span");
      state.className = "practice-card-state";
      if (status.done) state.append(siteIcon("check"), localized(["تم", "Done"]));
      else if (status.started) state.textContent = uiText("كمّل", "Resume");
      else state.append(siteIcon("arrow"));
      link.append(main, state);
      row.append(link);
      cards.push(row);
    }
    $("List").replaceChildren(...cards);
    $("FilteredCount").textContent = cards.length === items.length ? "" : uiText(
      uiNumber(cards.length) + " تمرين", cards.length + " matching exercises"
    );
    $("TrackProgress").textContent = uiText(
      "أكملت " + uiNumber(done) + " من " + uiNumber(items.length),
      done + " of " + items.length + " complete"
    );
  }

  function matchesFilters(item) {
    return (!levelFilter.value || item.level === levelFilter.value)
      && (!topicFilter.value || item.topic === topicFilter.value);
  }

  function updateLessonLink(track = window.getLearningResumeTrack?.()) {
    const target = { html: "web", css: "web", js: "web", angular: "angular", database: "sql", csharp: "csharp" }[track];
    lessonLink.hidden = !target;
    if (target) lessonLink.href = "#practice/" + target;
  }

  function save() {
    try {
      const key = prefix + lab.id;
      const saved = readJson(key);
      if (saved?.answers?.length > checkpoint.answers.length) {
        const restored = restoreCheckpoint(lab, saved);
        if (restored.answers.length > checkpoint.answers.length) {
          checkpoint = restored;
          return true;
        }
      }
      localStorage.setItem(key, JSON.stringify(checkpoint));
    } catch {}
    return false;
  }

  function feedback(text, kind = "") {
    $("Feedback").textContent = text;
    $("Feedback").dataset.kind = kind;
  }

  const currentStep = () => lab?.steps[checkpoint.cursor];
  const snippetsFor = (limit = checkpoint.answers.length) =>
    Object.fromEntries(checkpoint.answers.slice(0, limit).filter(answer => answer.code).map(answer => [answer.id, answer.code]));

  function showOutput(step, passed) {
    const chosen = checkpoint.answers[checkpoint.cursor]?.result;
    const previous = checkpoint.answers.slice(0, checkpoint.cursor).findLast(answer => answer.result)?.result;
    const latest = attempt?.result || chosen || (!step ? previous : null);
    const canCompare = !!step && (step.kind === "css" ? passed : !!latest && ["sql", "csharp"].includes(step.kind));
    $("Compare").hidden = !canCompare;
    for (const button of compareButtons) button.setAttribute("aria-pressed", String(button.dataset.practiceCompare === compare));
    const previewSnippets = snippetsFor(canCompare && compare === "before" ? checkpoint.cursor : checkpoint.cursor + 1);
    const webPreview = lab.web && (step?.kind !== "choice" || step.id === "review")
      && (lab.web.initialPreview || Object.keys(previewSnippets).length > 0);
    frame.hidden = !webPreview;
    $("Visual").hidden = !!webPreview;
    if (webPreview) {
      $("OutputTitle").textContent = uiText("معاينة تطبيقك", "Your preview");
      const content = JSON.stringify([lab.id, step?.id, previewSnippets]);
      if (content !== previewContents) {
        previewContents = content;
        $("Measure").hidden = true;
        frame.srcdoc = practiceFrameSource(lab, step, previewSnippets, ++previewId);
      }
      return;
    }
    previewContents = "";
    $("Measure").hidden = true;
    const result = compare === "after" && latest ? latest : null;
    const fixtureTable = lab.fixture?.tables.find(table => table.name === step?.table);
    const input = step?.kind === "csharp" && step.cases[0]?.input;
    let title, visual;
    if (result) {
      title = uiText("النتيجة الفعلية", "Actual result");
      if (result.columns?.length) visual = practiceTable(result.columns, result.rows);
      else if (Object.hasOwn(result, "text")) visual = practiceConsole(result.text);
      else visual = practiceConsole(uiText("مافيش صفوف للعرض", "No rows to display"));
    } else if (input) {
      title = uiText("مدخل التجربة", "Sample input");
      visual = practiceConsole(input);
    } else if (previous?.columns?.length || typeof previous?.text === "string") {
      title = uiText("آخر نتيجة", "Last result");
      visual = previous.columns?.length ? practiceTable(previous.columns, previous.rows) : practiceConsole(previous.text);
    } else if (fixtureTable) {
      title = uiText("بيانات البداية", "Starting data");
      visual = practiceTable(fixtureTable.columns, fixtureTable.rows, fixtureTable.name);
    } else {
      title = uiText("خريطة التطبيق", "Exercise diagram");
      visual = practiceSketch(lab.sketch);
    }
    $("OutputTitle").textContent = title;
    $("Visual").replaceChildren(visual);
    const params = step?.cases?.[0]?.params;
    if (params) {
      $("Measure").textContent = Object.entries(params).map(([name, value]) => name + " = " + value).join(" · ");
      $("Measure").dir = "ltr";
      $("Measure").hidden = false;
    }
  }

  function approve(answer) {
    if (!lab || checkpoint.cursor !== checkpoint.answers.length) return;
    checkpoint.answers.push({ id: currentStep().id, ...answer });
    checkpoint.draft = null;
    attempt = null;
    compare = "after";
    save();
    if (checkpoint.answers.length === lab.steps.length) {
      celebrateCorrect({ track: practiceTracks[lab.track].reward, lessonId: "practice-" + lab.id, stepId: "complete" }, "attempt");
    }
    renderStep();
    const focusTarget = $("Compare").hidden ? $("Next") : compareButtons[1];
    focusTarget.focus({ preventScroll: true });
  }

  function renderStep() {
    const step = currentStep();
    const passed = checkpoint.cursor < checkpoint.answers.length;
    const editing = step && !passed && codeKinds.has(step.kind);
    const choosing = step?.kind === "choice" && !passed;
    $("StepCount").textContent = step
      ? uiText("خطوة " + uiNumber(checkpoint.cursor + 1) + " من " + uiNumber(lab.steps.length), "Step " + (checkpoint.cursor + 1) + " of " + lab.steps.length)
      : uiText("اكتمل التمرين", "Exercise complete");
    $("StepTitle").textContent = step ? localized(step.title) : uiText("التطبيق جاهز", "Your exercise is ready");
    $("Task").textContent = step ? localized(step.task) : localized(lab.goal);
    $("Options").hidden = !choosing;
    if (choosing) {
      $("Options").replaceChildren(...step.options.map((option, index) => {
        const button = document.createElement("button");
        button.type = "button";
        button.textContent = localized(option);
        button.addEventListener("click", () => {
          if (index === step.correct) approve({ code: null });
          else feedback(localized(step.hint), "retry");
        });
        return button;
      }));
    }
    const snippets = snippetsFor(checkpoint.cursor);
    $("Form").hidden = !editing;
    $("Run").textContent = localized(step?.kind === "angular" ? labels.check : labels.run);
    $("Run").disabled = !!job;
    $("Stop").hidden = !job;
    code.readOnly = !!job;
    if (editing) {
      $("CodeLabel").textContent = uiText("كود الخطوة · " + languageNames[step.kind], "Step code · " + languageNames[step.kind]);
      code.value = checkpoint.draft?.id === step.id ? checkpoint.draft.value : practiceStarter(step, snippets);
    }
    const marker = uiText("كودك هنا", "Your code here");
    const context = editing && (step.template ? expandPracticeTemplate(step.template, { ...snippets, edit: step.kind === "angular" ? "…" : "// " + marker })
      : step.kind === "css" ? step.selector + " {\n  /* " + marker + " */\n}"
        : step.kind === "js" ? expandPracticeTemplate(lab.web.js || "", { ...snippets, [step.id]: "// " + marker })
          : "");
    $("Context").hidden = !context;
    if (context) $("ContextCode").textContent = context;
    $("Hint").hidden = !editing || !step.hint;
    if (!$("Hint").hidden) {
      $("HintText").textContent = localized(step.hint);
      $("DetailHintText").textContent = localized(step.detailHint || detailHints[step.kind]);
    }
    const example = editing && (step.example || step.canonical);
    const snippet = Array.isArray(example) ? localized(example) : example || "";
    $("Solution").hidden = !snippet;
    $("Example").hidden = !snippet;
    $("ExampleCode").textContent = snippet && step.template
      ? expandPracticeTemplate(step.template, { ...snippets, edit: snippet })
      : snippet;
    $("Diagnostics").hidden = !attempt?.diagnostic;
    $("DiagnosticText").textContent = attempt?.diagnostic || "";
    $("Back").hidden = checkpoint.cursor === 0 || !!job;
    $("Next").hidden = !step || !passed;
    $("Next").textContent = checkpoint.cursor + 1 === lab.steps.length
      ? uiText("اعرض النتيجة", "View result")
      : uiText("الخطوة التالية", "Next step");
    $("NextLab").hidden = !!step;
    const passedCopy = step?.bridge?.direction === "write"
      ? ["ناتج C# وصل كوسيط لـSQL. شوف الجدول بعد التنفيذ.", "The C# output was bound as a SQL parameter. Check the resulting table."]
      : successCopy[step?.kind];
    feedback(attempt?.error ? localized(attempt.error) : passed && passedCopy ? localized(passedCopy) : "",
      attempt?.error ? "retry" : passed ? "success" : "");
    showOutput(step, passed);
  }

  function stop() {
    if (job) {
      job.abort();
      job = null;
    }
    runners.stop();
  }

  function openLab(item) {
    if (lab?.id === item.id) return;
    if (job) stop();
    lab = item;
    checkpoint = restoreCheckpoint(item, readJson(prefix + item.id));
    attempt = null;
    compare = "after";
    $("LabTitle").textContent = localized(item.title);
    $("LabGoal").textContent = localized(item.goal);
    $("LabExit").href = "#practice/" + item.track;
    const useFilters = catalogTrack === item.track && matchesFilters(item);
    const list = practiceLabs.filter(candidate => candidate.track === item.track && (!useFilters || matchesFilters(candidate)));
    const next = list[list.indexOf(item) + 1];
    $("NextLab").href = next ? practiceRoute(next) : $("LabExit").href;
    $("NextLab").textContent = next ? uiText("التمرين التالي", "Next exercise") : localized(labels.exercises);
    $("Data").hidden = !item.fixture;
    closeStepHelp();
    $("Data").open = false;
    if (item.fixture) {
      $("DataTables").replaceChildren(...item.fixture.tables.map(table => practiceTable(table.columns, table.rows, table.name)));
    }
    renderStep();
  }

  function navigate({ view, fragment }) {
    if (view === "practice-lab") {
      const [, track, id] = (fragment || "").split("/");
      const item = practiceLabs.find(candidate => !candidate.href && candidate.track === track && candidate.id === id);
      if (item) return openLab(item);
      return window.navigateLearningView("practice");
    }
    if (job || (lab && view !== "practice")) stop();
    lab = null;
    if (previewContents) {
      previewContents = "";
      frame.srcdoc = "";
    }
    if (view === "practice") renderCatalog(fragment?.split("/")[1] || catalogTrack);
    if (view === "lesson") updateLessonLink();
  }

  function move(offset) {
    if (job || !lab) return;
    checkpoint.cursor = Math.min(Math.max(checkpoint.cursor + offset, 0), checkpoint.answers.length);
    attempt = null;
    compare = "after";
    closeStepHelp();
    save();
    renderStep();
    $("StepTitle").focus();
  }

  function closeStepHelp() {
    for (const id of ["Context", "Hint", "DetailHint", "Solution", "Diagnostics"]) $(id).open = false;
  }

  $("Form").addEventListener("submit", async event => {
    event.preventDefault();
    if (job || !lab || $("Form").hidden || checkpoint.cursor !== checkpoint.answers.length) return;
    const step = currentStep();
    const run = new AbortController();
    job = run;
    $("Run").disabled = true;
    $("Stop").hidden = !["sql", "csharp"].includes(step.kind);
    $("Back").hidden = true;
    $("Diagnostics").hidden = true;
    code.readOnly = true;
    feedback(uiText("جاري تشغيل الخطوة…", "Running this step…"));
    const result = await checkPracticeStep(lab, step, code.value, snippetsFor(), runners, run.signal).catch(() => null);
    if (job !== run) return;
    job = null;
    if (result?.code) approve(result);
    else {
      attempt = result;
      compare = "after";
      renderStep();
    }
  });
  code.addEventListener("input", () => {
    if (!lab || !currentStep() || $("Form").hidden) return;
    checkpoint.draft = { id: currentStep().id, value: code.value };
    if (save()) renderStep();
  });
  $("Back").addEventListener("click", () => move(-1));
  levelFilter.addEventListener("change", renderCards);
  topicFilter.addEventListener("change", renderCards);
  $("Next").addEventListener("click", () => move(1));
  $("Stop").addEventListener("click", () => {
    stop();
    attempt = null;
    renderStep();
    feedback(uiText("أوقفت التشغيل. تقدر تراجع السطر وتجرّب تاني.", "Stopped. Review the line and try again."));
  });
  for (const button of compareButtons) button.addEventListener("click", () => {
    compare = button.dataset.practiceCompare;
    showOutput(currentStep(), checkpoint.cursor < checkpoint.answers.length);
  });
  window.addEventListener("message", event => {
    const value = event.data;
    if (!lab || frame.hidden || labView.hidden || event.source !== frame.contentWindow || value?.channel !== practicePreviewMessage || value.id !== previewId) return;
    if (Number.isFinite(value.height)) frame.style.height = Math.max(100, Math.min(290, Math.ceil(value.height) + 10)) + "px";
    const step = currentStep();
    if (step?.kind === "interact" && value.interacted === true) approve({ code: null });
    if (step?.measure && typeof value.value === "string" && value.value) {
      $("Measure").textContent = localized(step.measure.label) + " · " + value.value;
      $("Measure").dir = "";
      $("Measure").hidden = false;
    }
  });
  window.addEventListener("steplearn:coursechange", event => updateLessonLink(event.detail.course));
  window.addEventListener("steplearn:viewchange", event => navigate(event.detail));
  window.addEventListener("pagehide", stop);
  window.addEventListener("pageshow", event => { if (event.persisted && lab) renderStep(); });
  window.addEventListener("storage", event => {
    if (document.getElementById("practice").hidden) return;
    if (event.key?.startsWith(prefix) || event.key === invitationKey) renderCatalog(catalogTrack);
  });
  updateLessonLink();
  let fragment;
  try { fragment = decodeURIComponent(location.hash.slice(1)); } catch {}
  navigate({ view: document.documentElement.dataset.learningView, fragment });
}

if (document.readyState === "complete") installPractice();
else document.addEventListener("DOMContentLoaded", installPractice, { once: true });
