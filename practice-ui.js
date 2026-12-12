import "./practice.css";
import { practiceLabs, practiceLevels, practiceRoute, practiceTopics, practiceTracks } from "./practice-catalog.js";
import { buildSteps } from "./guided-web-steps.js";
import { restoreBuildAnswers } from "./guided-web-engine.js";
import { checkPracticeStep, checkWebSnippet, expandPracticeTemplate, practiceInputLimit, practiceStarter } from "./practice-check.js";
import { isValidJsSyntax } from "./practice-web-check.js";
import { createPracticeRunners } from "./practice-runners.js";
import { practiceConsole, practiceFrameSource, practicePreviewMessage, practiceSketch, practiceTable } from "./practice-output.js";
import { uiNumber, uiText } from "./site-preferences.js";
import { celebrateCorrect } from "./learner-rewards.js";
import { siteIcon } from "./site-icons.js";
import { classifyPracticeError, practiceGuidance, practiceHintStatus, practiceJournalContext } from "./practice-feedback.js";
import { buildCsharpHintOptions, diagnoseCsharpAttempt, usableCsharpNarration } from "./practice-csharp-coach.js";
import { localTutor } from "./local-tutor.js";
import { activeLearner, renderWeekly, weeklyJournal } from "./local-teaching-ui.js";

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
  diagnostics: ["تفاصيل الخطأ من المشغّل", "Runner error details"],
  accepted: ["كودك المقبول", "Your accepted code"],
  back: ["الخطوة السابقة", "Previous step"]
};
const localized = pair => uiText(...pair);
const codeKinds = new Set(["html", "css", "js", "angular", "sql", "csharp"]);
const languageNames = { html: "HTML", css: "CSS", js: "JavaScript", angular: "Angular", sql: "SQL", csharp: "C#" };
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
  const params = candidate.params && typeof candidate.params === "object"
    ? Object.fromEntries(Object.entries(candidate.params).slice(0, 8).map(([k, v]) => [String(k).slice(0, 40), String(v).slice(0, 240)]))
    : undefined;
  return params ? { columns, rows, params } : { columns, rows };
}

function restoreCheckpoint(lab, saved) {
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
  let pendingPreview;
  let hintVersions = { 1: 0, 2: 0 };
  let pendingHints = { 1: null, 2: null };
  let attemptVersion = 0;
  let compare = "after";
  let previewId = 0;
  let previewContents = "";

  const runners = createPracticeRunners(message => {
    if (!job) return;
    const percent = /(\d+)[٪%]/.exec(message)?.[1];
    feedback(percent ? uiText("تحميل .NET " + percent + "٪", "Loading .NET " + percent + "%") :
      uiText("جاري تجهيز مترجم .NET وتشغيل الخطوة…", "Preparing the .NET compiler and running the step…"));
  }, window.LearnStepPracticeWorkerFactory);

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
      else state.append(uiText("ابدأ التمرين","Start exercise"), siteIcon("arrow"));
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

  function recordPractice(kind, step, data) {
    if (!lab || !step) return;
    const fallbackTrack = practiceTracks[lab.track]?.reward || "js";
    const context = practiceJournalContext(lab, step, uiText("ar", "en"), fallbackTrack);
    if (weeklyJournal.record(activeLearner(), context, kind, data)) {
      window.dispatchEvent(new Event("steplearn:progress-saved"));
    }
    renderWeekly();
  }

  function clearPendingHints() {
    hintVersions[1]++;
    hintVersions[2]++;
    pendingHints = { 1: null, 2: null };
  }

  function paintErrorPinpoint(label = "") {
    const pinpointEl = $("ErrorPinpoint");
    if (!pinpointEl) return;
    pinpointEl.hidden = !label;
    pinpointEl.textContent = label;
  }

  function paintErrorStatus(text = "", hidden = !text) {
    const statusEl = $("ErrorStatus");
    if (!statusEl) return;
    statusEl.hidden = hidden;
    statusEl.textContent = text;
  }

  function paintHintStatus(resolution = "pending") {
    const statusEl = $("HintStatus");
    if (!statusEl) return;
    const status = practiceHintStatus(localTutor.state, localTutor.enabled, resolution);
    statusEl.hidden = status.hidden;
    let copy = status.text ? localized(status.text) : "";
    if (copy && localTutor.state === "loading" && Number.isFinite(localTutor.progress)) {
      copy += " (" + uiNumber(Math.round(localTutor.progress)) + "%)";
    }
    statusEl.textContent = copy;
  }

  const currentStep = () => lab?.steps[checkpoint.cursor];
  const snippetsFor = (limit = checkpoint.answers.length) =>
    Object.fromEntries(checkpoint.answers.slice(0, limit).filter(answer => answer.code).map(answer => [answer.id, answer.code]));

  function showOutput(step, passed) {
    const chosen = checkpoint.answers[checkpoint.cursor]?.result;
    const previous = checkpoint.answers.slice(0, checkpoint.cursor).findLast(answer => answer.result)?.result;
    const latest = attempt?.result || chosen || (!step ? previous : null);
    const evidence = attempt?.evidence;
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
    const input = evidence?.input ?? (step?.kind === "csharp" ? step.cases[0]?.input : undefined);
    let title, visual;
    if (result) {
      title = evidence ? uiText("نتيجة محاولتك في الحالة " + uiNumber(evidence.caseNumber), "Your result for case " + evidence.caseNumber)
        : uiText("النتيجة الفعلية", "Actual result");
      if (result.columns?.length) visual = practiceTable(result.columns, result.rows);
      else if (Object.hasOwn(result, "text")) visual = practiceConsole(result.text);
      else visual = practiceConsole(uiText("مافيش صفوف للعرض", "No rows to display"));
    } else if (typeof input === "string") {
      title = evidence ? uiText("مدخل الحالة " + uiNumber(evidence.caseNumber), "Input for case " + evidence.caseNumber)
        : uiText("مدخل التجربة", "Sample input");
      visual = practiceConsole(input);
    } else if ((step?.kind === "choice" || step?.bridge?.direction === "read") &&
        (previous?.columns?.length || typeof previous?.text === "string")) {
      title = step.bridge?.direction === "read" ? uiText("الصفوف اللي هتدخل لـ C#", "Rows passed into C#")
        : uiText("آخر نتيجة", "Last result");
      visual = previous.columns?.length ? practiceTable(previous.columns, previous.rows) : practiceConsole(previous.text);
    } else if (fixtureTable) {
      title = uiText("بيانات البداية", "Starting data");
      visual = practiceTable(fixtureTable.columns, fixtureTable.rows, fixtureTable.name);
    } else {
      title = uiText("خريطة التطبيق", "Exercise diagram");
      visual = practiceSketch(lab.sketch);
    }
    $("OutputTitle").textContent = title;
    const visualNodes = [visual];
    const expected = compare === "after" && !passed ? attempt?.expected : null;
    if (expected) {
      const box = document.createElement("div");
      box.className = "practice-expected";
      const heading = document.createElement("h5");
      heading.className = "practice-expected-title";
      heading.textContent = evidence
        ? uiText("النتيجة المطلوبة في الحالة " + uiNumber(evidence.caseNumber), "Expected result for case " + evidence.caseNumber)
        : uiText("النتيجة المطلوبة", "Expected result");
      const content = expected.rows
        ? practiceTable(expected.columns || result?.columns || [], expected.rows)
        : practiceConsole(expected.text);
      box.append(heading, content);
      visualNodes.push(box);
    }
    $("Visual").replaceChildren(...visualNodes);
    const params = evidence?.params ?? chosen?.params ?? latest?.params ?? step?.cases?.[0]?.params;
    if (params) {
      $("Measure").textContent = Object.entries(params).map(([name, value]) => name + " = " + value).join(" · ");
      $("Measure").dir = "ltr";
      $("Measure").hidden = false;
    }
  }

  function approve(answer) {
    if (!lab || checkpoint.cursor !== checkpoint.answers.length) return;
    const step = currentStep();
    checkpoint.answers.push({ id: step.id, ...answer });
    checkpoint.draft = null;
    attempt = null;
    attemptVersion++;
    clearPendingHints();
    compare = "after";
    save();
    recordPractice("attempt", step, { passed: true });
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
    const format = choosing ? uiText("اختار إجابة واحدة.", "Choose one answer.")
      : editing ? {
        html: uiText("اكتب الوسم أو الجزء المطلوب في المحرّر.", "Enter the requested HTML fragment."),
        css: uiText("اكتب تصريح CSS للعنصر المطلوب.", "Enter the CSS declaration for the target element."),
        js: uiText("اكتب السطر المطلوب جوّه المحرّر، وشوف الناتج في المعاينة.", "Enter the requested JavaScript and check the preview."),
        angular: uiText("افتح الكود المحيط واكتب مكان الجزء الناقص بس.", "Open the surrounding code and fill only the missing fragment."),
        sql: uiText("اكتب أمر SQL واحد وشغّله على بيانات التمرين.", "Run one SQL statement against the exercise data."),
        csharp: uiText("افتح الكود المحيط لو عايز تعرف مكان السطر، وبعدين شغّله على مدخل التجربة.", "Use the surrounding code to locate the edit, then run it with the sample input.")
      }[step.kind] : "";
    $("Format").textContent = format;
    $("Format").hidden = !format;
    $("Options").hidden = !choosing;
    if (choosing) {
      $("Options").replaceChildren(...step.options.map((option, index) => {
        const button = document.createElement("button");
        button.type = "button";
        button.textContent = localized(option);
        button.addEventListener("click", () => {
          if (index === step.correct) approve({ code: null });
          else {
            recordPractice("attempt", step, { passed: false, errorType: "concept" });
            feedback(uiText("الاختيار ده مش مناسب للمطلوب هنا. راجع السؤال أو افتح التلميح.",
              "This choice does not fit the task. Review the question or open the hint."), "retry");
          }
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
    const accepted = step && passed ? checkpoint.answers[checkpoint.cursor]?.code : "";
    $("Accepted").hidden = !accepted;
    $("AcceptedCode").textContent = accepted || "";
    const marker = uiText("كودك هنا", "Your code here");
    const context = editing && (step.template ? expandPracticeTemplate(step.template, { ...snippets, edit: step.kind === "angular" ? "…" : "// " + marker })
      : step.kind === "css" ? step.selector + " {\n  /* " + marker + " */\n}"
        : step.kind === "js" ? expandPracticeTemplate(lab.web.js || "", { ...snippets, [step.id]: "// " + marker })
          : step.kind === "sql" && ((step.depends || []).map(id => snippets[id]).concat(step.cases?.[0]?.setup || "").filter(Boolean)).join("\n"));
    $("Context").hidden = !context;
    if (context) $("ContextCode").textContent = context;
    $("Hint").hidden = !step || passed;
    pendingHints = { 1: null, 2: null };
    if ($("HintStatus")) {
      $("HintStatus").hidden = true;
      $("HintStatus").textContent = "";
    }
    if (!$("Hint").hidden) {
      const [first, detail] = practiceGuidance(lab, step, attempt);
      $("HintText").textContent = localized(first);
      $("DetailHintText").textContent = localized(detail);
      delete $("HintText").dataset.model;
      delete $("DetailHintText").dataset.model;
    }
    const example = choosing ? step.options[step.correct] : editing && (step.example || step.canonical);
    const snippet = Array.isArray(example) ? localized(example) : example || "";
    $("Solution").hidden = !snippet;
    $("Example").hidden = !snippet;
    $("ExampleCode").textContent = snippet;
    $("Diagnostics").hidden = !attempt?.diagnostic;
    $("DiagnosticText").textContent = attempt?.diagnostic || "";
    paintErrorPinpoint(attempt?.diagnosis?.pinpointLabel ? localized(attempt.diagnosis.pinpointLabel) : "");
    if (!attempt?.error) paintErrorStatus("", true);
    const evidence = attempt?.evidence;
    const caseParts = [];
    if (evidence) {
      caseParts.push(uiText("الحالة " + uiNumber(evidence.caseNumber), "Case " + evidence.caseNumber));
      if (typeof evidence.input === "string") {
        const preview = evidence.input.split("\n").slice(0, 3).join(" | ").slice(0, 170);
        caseParts.push(uiText("المدخل " + (preview || "فارغ"), "Input " + (preview || "empty")));
      }
    }
    $("Case").hidden = !caseParts.length;
    $("Case").textContent = caseParts.join(" · ");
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
    clearPendingHints();
    attemptVersion++;
    clearTimeout(pendingPreview?.timeout);
    pendingPreview = null;
    if (job) {
      job.abort();
      job = null;
    }
    runners.stop();
  }

  function openLab(item) {
    if (lab?.id === item.id && checkpoint?.answers?.length <= (readJson(prefix + item.id)?.answers?.length || 0)) return;
    if (job) stop();
    lab = item;
    checkpoint = restoreCheckpoint(item, readJson(prefix + item.id));
    attempt = null;
    attemptVersion++;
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
    $("Data").open = Boolean(item.fixture) && window.matchMedia?.("(min-width: 1100px)")?.matches === true;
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
    attemptVersion++;
    compare = "after";
    closeStepHelp();
    save();
    renderStep();
    $("StepTitle").focus();
  }

  function closeStepHelp() {
    clearPendingHints();
    for (const id of ["Context", "Hint", "DetailHint", "Solution", "Accepted", "Diagnostics"]) $(id).open = false;
    if ($("HintStatus")) {
      $("HintStatus").hidden = true;
      $("HintStatus").textContent = "";
    }
  }

  function requestCsharpErrorExplanation(step, targetAttempt, diagnosis, lang) {
    if (!localTutor.enabled || localTutor.state === "failed") {
      targetAttempt.errorModelDone = true;
      if (localTutor.enabled && localTutor.state === "failed") {
        paintErrorStatus(uiText(
          "تعذّر تشغيل النموذج المحلي — ظاهر هنا شرح الخطأ المبدئي.",
          "The local model could not start — showing the built-in error explanation."
        ), false);
      } else {
        paintErrorStatus("", true);
      }
      return;
    }
    const myAttemptVersion = ++attemptVersion;
    const baseSummary = localized(diagnosis.summary);
    const options = diagnosis.options.map(option => localized([option.ar, option.en]));
    const currentAttempt = () =>
      attemptVersion === myAttemptVersion &&
      attempt === targetAttempt &&
      currentStep() === step &&
      !job;

    paintErrorStatus(
      localTutor.state === "ready"
        ? uiText("المدرّب المحلي بيحلّل سبب الخطأ…", "The local coach is analyzing this error…")
        : uiText("النموذج المحلي بيتجهّز. ظاهر هنا شرح الخطأ المبدئي.", "The local model is getting ready. Showing the initial error explanation."),
      false
    );

    let selectedByModel = false;
    const applyErrorText = (text, statusCopy) => {
      if (!currentAttempt()) return;
      const chosen = String(text || "").trim();
      const combined = chosen && !chosen.includes(baseSummary)
        ? (diagnosis.kind === "output" && !/(?:أول اختلاف في سطر الناتج|output line)/i.test(chosen) ? baseSummary + " " + chosen : chosen)
        : (chosen || baseSummary);
      feedback(combined, "retry");
      paintErrorStatus(statusCopy, false);
    };

    void localTutor.compose({
      purpose: "error",
      track: "csharp",
      language: lang,
      concept: localized(step.title),
      diagnostic: diagnosis.kind,
      stage: 1,
      excerpt: code.value.slice(0, 440),
      lesson: localized(step.task),
      evidence: diagnosis.evidence,
      options
    }, {
      current: currentAttempt,
      onChoice(choice) {
        if (!currentAttempt()) return;
        selectedByModel = true;
        targetAttempt.errorModelResolved = true;
        applyErrorText(
          options[choice],
          uiText("تفسير مختار بالنموذج المحلي", "Explanation selected by the local model")
        );
      }
    }).then(result => {
      if (!currentAttempt()) return;
      targetAttempt.errorModelDone = true;
      if (!result) {
        if (selectedByModel) return;
        if (localTutor.state === "failed") {
          paintErrorStatus(uiText(
            "تعذّر تشغيل النموذج المحلي — ظاهر هنا شرح الخطأ المبدئي.",
            "The local model could not start — showing the built-in error explanation."
          ), false);
        } else {
          paintErrorStatus("", true);
        }
        return;
      }
      targetAttempt.errorModelResolved = true;
      const narrated = usableCsharpNarration(result.text, {
        language: lang,
        anchors: diagnosis.anchors,
        example: step.example,
        prior: [baseSummary]
      }) ? result.text.trim() : null;
      if (narrated) {
        applyErrorText(narrated, uiText("تفسير مولّد محليًا", "Explanation generated locally"));
      } else {
        applyErrorText(options[result.choice], uiText("تفسير مختار بالنموذج المحلي", "Explanation selected by the local model"));
      }
    });
  }

  function finishAttempt(run, result) {
    if (job !== run) return;
    job = null;
    if (result?.code) approve(result);
    else {
      const step = currentStep();
      recordPractice("attempt", step, {
        passed: false,
        errorType: classifyPracticeError(step, result, code.value)
      });
      const hasCsharpEvidence = Boolean(
        result?.diagnostic ||
        result?.diagnostics?.length ||
        result?.exceptionType ||
        result?.result != null ||
        result?.expected != null
      );
      if (step?.kind === "csharp" && hasCsharpEvidence) {
        const lang = uiText("ar", "en");
        const diagnosis = diagnoseCsharpAttempt({
          lab,
          step,
          userCode: code.value,
          snippets: snippetsFor(checkpoint.cursor),
          attempt: result,
          language: lang
        });
        if (diagnosis) {
          const nextAttempt = { ...result, error: diagnosis.summary, diagnosis, errorModelResolved: false, errorModelDone: false };
          attempt = nextAttempt;
          compare = "after";
          renderStep();
          requestCsharpErrorExplanation(step, nextAttempt, diagnosis, lang);
          return;
        }
      }
      attempt = result;
      compare = "after";
      renderStep();
    }
  }

  function finishPreview(error, text) {
    const candidate = pendingPreview;
    if (!candidate) return;
    clearTimeout(candidate.timeout);
    pendingPreview = null;
    const mismatch = candidate.expected !== undefined && candidate.expected !== text;
    if (error || mismatch) {
      previewContents = "";
      finishAttempt(candidate.run, {
        error: error ? ["تعذّر تشغيل السطر في المعاينة. افتح تفاصيل الخطأ وراجع الكود المحيط.",
          "The preview could not run the statement. Check the error details and the surrounding code."]
          : ["الكود اشتغل، لكن النص اللي ظهر مختلف عن المطلوب. راجع القيمة اللي وصلت لـ output.",
            "The code ran, but the preview text differs from the task. Check the value sent to output."],
        diagnostic: error || undefined,
        result: mismatch ? { text: String(text ?? "") } : undefined,
        expected: mismatch ? { text: String(candidate.expected) } : undefined
      });
    } else finishAttempt(candidate.run, candidate.result);
  }

  $("Form").addEventListener("submit", async event => {
    event.preventDefault();
    if (job || !lab || $("Form").hidden || checkpoint.cursor !== checkpoint.answers.length) return;
    const step = currentStep();
    const run = new AbortController();
    job = run;
    clearPendingHints();
    attemptVersion++;
    paintErrorPinpoint("");
    paintErrorStatus("", true);
    checkpoint.draft = { id: step.id, value: code.value };
    const wasRestored = save();
    if (wasRestored) {
      job = null;
      renderStep();
      return;
    }
    $("Run").disabled = true;
    $("Stop").hidden = !["sql", "csharp", "js"].includes(step.kind);
    $("Back").hidden = true;
    $("Diagnostics").hidden = true;
    code.readOnly = true;
    feedback(uiText("جاري تشغيل الخطوة…", "Running this step…"));
    const result = await checkPracticeStep(lab, step, code.value, snippetsFor(), runners, run.signal).catch(() => ({
      error: ["تعذّر فحص المحاولة. كودك محفوظ، جرّب تشغيل الخطوة تاني.", "The check could not finish. Your code is saved. Try again."]
    }));
    if (job !== run) return;
    if (result?.code && step.kind === "js" && lab.web) {
      const id = ++previewId;
      pendingPreview = { id, run, result, expected: step.previewExpected,
        timeout: setTimeout(() => finishPreview(uiText("المعاينة ما ردّتش في الوقت المحدد.", "The preview did not respond in time.")), 5000) };
      previewContents = "";
      frame.hidden = false;
      $("Visual").hidden = true;
      frame.srcdoc = practiceFrameSource(lab, step, { ...snippetsFor(), [step.id]: result.code }, id);
      return;
    }
    finishAttempt(run, result);
  });
  code.addEventListener("input", () => {
    if (!lab || !currentStep() || $("Form").hidden) return;
    clearPendingHints();
    attemptVersion++;
    checkpoint.draft = { id: currentStep().id, value: code.value };
    if (save()) { renderStep(); return; }
    if (attempt) {
      attempt = null;
      const [first, detail] = practiceGuidance(lab, currentStep());
      $("HintText").textContent = localized(first);
      $("DetailHintText").textContent = localized(detail);
      delete $("HintText").dataset.model;
      delete $("DetailHintText").dataset.model;
      paintHintStatus("pending");
      $("Case").hidden = true;
      paintErrorPinpoint("");
      paintErrorStatus("", true);
      $("Diagnostics").hidden = true;
      $("Diagnostics").open = false;
      feedback("");
    }
  });
  code.addEventListener("keydown", event => {
    if ((event.ctrlKey || event.metaKey) && event.key === "Enter") {
      event.preventDefault();
      $("Form").requestSubmit($("Run"));
    }
  });
  function askForHint(stage) {
    const step = currentStep();
    if (!step) return;
    recordPractice("hint", step, { stage });
    const target = stage === 1 ? $("HintText") : $("DetailHintText");
    const activeStage = () => $("DetailHint").open ? 2 : 1;
    const isCsharpContext = step.kind === "csharp" || (step.kind === "choice" && (lab?.track === "csharp" || lab?.track === "combined"));
    const draftCode = !$("Form").hidden ? code.value : (checkpoint.draft?.value || "");
    const csharpHint = isCsharpContext
      ? buildCsharpHintOptions({
          lab,
          step,
          userCode: draftCode,
          snippets: snippetsFor(checkpoint.cursor),
          attempt,
          stage
        })
      : null;
    const [first, detail] = practiceGuidance(lab, step, attempt);
    const primary = stage === 1 ? first : detail;
    target.textContent = localized(csharpHint?.fallback || primary);
    delete target.dataset.model;
    if (!localTutor.enabled || localTutor.state === "failed") {
      pendingHints[stage] = null;
      if (stage === activeStage()) paintHintStatus("pending");
      return;
    }
    const id = ++hintVersions[stage];
    const options = csharpHint
      ? csharpHint.options.map(option => localized([option.ar, option.en]))
      : [
          localized(primary),
          localized(primary) + " " + localized(step.task),
          attempt?.error ? localized(attempt.error) + " " + localized(primary) : localized(primary) + " " + localized(step.title)
        ];
    const current = () =>
      hintVersions[stage] === id &&
      currentStep() === step &&
      !$("Hint").hidden &&
      $("Hint").open &&
      (stage === 1 || $("DetailHint").open);
    pendingHints[stage] = { id, stage, current };
    if (stage === activeStage()) paintHintStatus("pending");

    const track = step.kind === "csharp" ? "csharp" : lab.track;
    const lang = uiText("ar", "en");
    if (step.kind === "csharp") {
      let selectedByModel = false;
      const prior = [target.textContent];
      void localTutor.compose({
        track,
        concept: localized(step.title),
        purpose: "hint",
        stage,
        language: lang,
        options,
        excerpt: draftCode.slice(0, 440),
        diagnostic: attempt?.diagnosis?.kind || (attempt?.error ? localized(attempt.error) : ""),
        lesson: localized(step.task),
        evidence: csharpHint?.evidence
      }, {
        current,
        onChoice(choice) {
          if (!current()) return;
          selectedByModel = true;
          target.textContent = options[choice];
          target.dataset.model = "local";
          if (stage === activeStage()) paintHintStatus("local");
        }
      }).then(result => {
        if (pendingHints[stage]?.id === id) pendingHints[stage] = null;
        if (!current()) return;
        if (!result) {
          if (stage === activeStage()) {
            paintHintStatus(selectedByModel ? "local" : localTutor.state === "failed" ? "failed" : "fallback");
          }
          return;
        }
        const narrated = usableCsharpNarration(result.text, {
          language: lang,
          anchors: csharpHint?.anchors,
          example: step.example,
          prior
        }) ? result.text.trim() : null;
        target.textContent = narrated || options[result.choice];
        target.dataset.model = "local";
        if (stage === activeStage()) paintHintStatus("local");
      });
      return;
    }

    void localTutor.assess({
      track, concept: localized(step.title), purpose: "hint", stage, options,
      excerpt: checkpoint.draft?.value?.slice(0, 240), diagnostic: attempt?.error ? localized(attempt.error) : "",
      lesson: localized(step.task)
    }, { current }).then(choice => {
      if (pendingHints[stage]?.id === id) pendingHints[stage] = null;
      if (!current()) return;
      if (choice !== null) {
        target.textContent = options[choice];
        target.dataset.model = "local";
        if (stage === activeStage()) paintHintStatus("local");
      } else {
        if (stage === activeStage()) paintHintStatus(localTutor.state === "failed" ? "failed" : "fallback");
      }
    });
  }
  localTutor.subscribe(() => {
    if (lab && attempt?.diagnosis && !attempt.errorModelResolved) {
      if (!localTutor.enabled || (attempt.errorModelDone && localTutor.state === "ready")) {
        paintErrorStatus("", true);
      } else if (!attempt.errorModelDone) {
        if (localTutor.state === "failed") {
          paintErrorStatus(uiText(
            "تعذّر تشغيل النموذج المحلي — ظاهر هنا شرح الخطأ المبدئي.",
            "The local model could not start — showing the built-in error explanation."
          ), false);
        } else if (localTutor.state === "ready") {
          paintErrorStatus(uiText("المدرّب المحلي بيحلّل سبب الخطأ…", "The local coach is analyzing this error…"), false);
        } else {
          paintErrorStatus(uiText(
            "النموذج المحلي بيتجهّز. ظاهر هنا شرح الخطأ المبدئي.",
            "The local model is getting ready. Showing the initial error explanation."
          ), false);
        }
      }
    }
    if (!lab || $("Hint").hidden || !$("Hint").open) return;
    const activeTarget = $("DetailHint").open ? $("DetailHintText") : $("HintText");
    if (localTutor.enabled && localTutor.state !== "failed" && activeTarget.dataset.model === "local") {
      paintHintStatus("local");
      return;
    }
    const activeStage = $("DetailHint").open ? 2 : 1;
    const activePending = pendingHints[activeStage];
    const assessing = activePending && activePending.current();
    if (localTutor.state === "ready" && !assessing) {
      paintHintStatus("fallback");
      return;
    }
    paintHintStatus("pending");
  });
  $("Hint").addEventListener("toggle", () => { if ($("Hint").open && !$("Hint").hidden) askForHint(1); });
  $("DetailHint").addEventListener("toggle", () => { if ($("DetailHint").open && !$("Hint").hidden) askForHint(2); });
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
    if (pendingPreview?.id === value.id && (value.ready || value.error)) {
      finishPreview(value.error, value.text);
      return;
    }
    const step = currentStep();
    if (step?.kind === "interact" && value.interacted === true && checkpoint.cursor === checkpoint.answers.length) approve({ code: null });
    if (step?.kind === "interact" && value.interactionFailed && checkpoint.cursor === checkpoint.answers.length) {
      recordPractice("attempt", step, { passed: false, errorType: "output" });
      feedback(uiText("الضغط وصل للمعاينة. راقب المطلوب في السؤال وجرّب بالقيمة المناسبة.",
        "The preview received the click. Check the task and try again with a suitable value."), "retry");
    }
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
