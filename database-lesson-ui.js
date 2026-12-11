import "./database-lesson.css";
import { databaseLessonBinding } from "./database-lesson-catalog.js";
import { prepareDatabaseLesson, evaluateDatabaseSql } from "./database-lesson-plan.js";
import { databaseLessonVerification, databaseResultDraft, databaseVisualRecord, evaluateDatabaseAnswer, isDatabaseSceneVerified, predictionCell } from "./database-lesson-answer.js";
import { createPracticeRunners } from "./practice-runners.js";
import { practiceTable } from "./practice-output.js";
import { practiceInputLimit } from "./practice-check.js";
import { localTutor } from "./local-tutor.js";
import { activeLearner, weeklyJournal } from "./local-teaching-ui.js";
import { celebrateCorrect } from "./learner-rewards.js";
import { uiNumber, uiText } from "./site-preferences.js";

const host = document.getElementById("databaseScene");
const original = document.getElementById("databaseOriginalToggle");
const body = document.getElementById("databaseSceneBody");
const article = host.closest("article");
const text = pair => uiText(...pair);
const labelFor = value => Array.isArray(value) ? text(value) : value;
const focusCopy = {
  correct: ["إجابتك صحيحة.", "Your answer is correct."],
  retry: ["جرّب تاني بعد مراجعة السؤال أو افتح «تلميح».", "Review the task and try again, or open a hint."],
  clarify: ["حدّدت لك مكان البداية في التوجيه.", "The guidance shows you where to start."],
  order: ["القيم موجودة. راجع ترتيب الصفوف حسب ORDER BY.", "The values are there. Check the row order specified by ORDER BY."],
  extra: ["فيه صف زيادة. راجع الصفوف اللي الشرط بيثبّتها.", "There is an extra row. Check which rows the condition keeps."],
  partial: ["الجزء الصحيح اتحفظ. كمّل الخانة اللي عليها الدور.", "The verified part is saved. Complete the highlighted missing cell."],
  solution: ["ده حل الخطوة للمراجعة. التحقق من الإجابة هو اللي بيحسب إكمال اللقطة.", "Here is this step’s solution for review. Passing verification is required to count this scene."]
};

let context, session;
let version = 0;

function node(tag, copy, className) {
  const element = document.createElement(tag);
  if (copy !== undefined && copy !== null) element.textContent = copy;
  if (className) element.className = className;
  return element;
}

function button(copy, run, className = "quiet") {
  const element = node("button", copy, className);
  element.type = "button";
  element.addEventListener("click", run);
  return element;
}

function codeBlock(code, active, full) {
  const pre = node("pre", "", "practice-code db-sql");
  const content = node("code");
  pre.dir = "ltr";
  pre.lang = "en";
  // Keep the authored query intact and mark its active fragment.
  const wanted = active?.match(/^(?:INNER |LEFT |FULL |RIGHT )?JOIN\s+\w+/i)?.[0]?.replace(/^INNER\s+/i, "") || active;
  const match = full && wanted ? code.toLowerCase().indexOf(wanted.toLowerCase()) : -1;
  if (match < 0) content.append(code);
  else content.append(code.slice(0, match), node("mark", code.slice(match, match + wanted.length)), code.slice(match + wanted.length));
  pre.append(content);
  return pre;
}

function showTable(data) {
  const name = data.name === "الناتج" ? uiText("جدول الناتج", "Result table") : labelFor(data.name);
  const wrapper = practiceTable(data.columns.map(labelFor), data.rows.map(row => row.map(labelFor)), name);
  wrapper.classList.add("db-source-table");
  wrapper.setAttribute("role", "region");
  wrapper.setAttribute("aria-label", name || uiText("البيانات", "Data"));
  const table = wrapper.querySelector("table");
  if (Array.isArray(data.name)) table.dir = document.documentElement.dir;
  const rows = Array.from(table.tBodies[0].rows);
  for (const [row, column] of data.marks || []) {
    const index = data.columns.indexOf(column);
    rows[row]?.cells[index]?.classList.add("db-active-cell");
    table.tHead.rows[0].cells[index]?.classList.add("db-active-cell");
  }
  for (const [row, column] of data.empty || []) {
    const cell = rows[row]?.cells[column];
    if (cell) {
      cell.textContent = "____";
      cell.classList.add("db-empty-cell");
      cell.setAttribute("aria-label", uiText("خانة ناقصة", "Missing cell") + " " + labelFor(data.columns[column]));
    }
  }
  if (!rows.length) {
    const cell = table.tBodies[0].insertRow().insertCell();
    cell.colSpan = Math.max(1, data.columns.length);
    cell.textContent = data.waiting ? uiText("الصفوف هتظهر بعد التحقق من المحاولة.", "Rows appear after your attempt is checked.")
      : uiText("لا توجد صفوف في هذه اللقطة.", "There are no rows in this scene.");
  }
  return wrapper;
}

function disclosure(label, ...children) {
  const element = node("details", "", "db-disclosure");
  element.append(node("summary", label), ...children);
  return element;
}

function currentScene() { return session.plan.scenes[session.record.cursor]; }
function currentAnswer() { return session.record.answers[currentScene().id]; }
function storageKey(plan, learner) { return "learnstep-db-visual-v1:" + learner + ":" + plan.lesson.id; }

function restore(plan, learner) {
  try {
    return databaseVisualRecord(plan, JSON.parse(localStorage.getItem(storageKey(plan, learner)) || "null"));
  } catch { return databaseVisualRecord(plan); }
}

function save() {
  if (!session?.record) return;
  try { localStorage.setItem(storageKey(session.plan, session.learner), JSON.stringify(session.record)); } catch {}
}

function record(kind, outcome, stage) {
  const { lesson } = session.plan;
  const scene = currentScene();
  if (weeklyJournal.record(session.learner, {
    track: "database", lessonId: lesson.legacyId, lessonIndex: lesson.order,
    stepId: "visual-" + scene.id, publicConcept: lesson.title, activity: scene.kind
  }, kind, { passed: outcome?.status === "correct", errorType: outcome?.errorType, stage })) {
    window.dispatchEvent(new Event("steplearn:progress-saved"));
  }
}

function activeField(scene, answer) {
  const pending = scene.kind === "predict" ? predictionCell(scene, answer) : null;
  if (pending) {
    const field = scene.expected.columns[pending.columnIndex];
    const row = scene.expected.rows[pending.rowIndex];
    const caption = answer.shaped || answer.cells.includes(pending.rowIndex + ":0") ? row[0] : null;
    const rowLabel = uiNumber(pending.rowIndex + 1);
    return caption === null ? uiText(
      "اكتب قيمة " + field + " للصف رقم " + rowLabel + " في جدول الناتج.",
      "Enter " + field + " for row " + rowLabel + " of the result table."
    ) : uiText(
      "إيه قيمة " + field + " للصف اللي فيه " + caption + "؟",
      "What is the value of " + field + " for the row with " + caption + "?"
    );
  }
  return text(scene.prompt);
}

function taskFocus(scene, answer) {
  const target = scene.kind === "predict" ? predictionCell(scene, answer) : null;
  if (target) {
    const field = scene.expected.columns[target.columnIndex];
    const row = scene.expected.rows[target.rowIndex];
    const heading = scene.expected.columns[0];
    const rowName = answer.shaped || answer.cells.includes(target.rowIndex + ":0") ? row[0] : null;
    const source = rowName !== null && scene.tables.find(table => table.columns.includes(field) &&
      table.columns.includes(heading) && table.rows.some(item => item[table.columns.indexOf(heading)] === rowName));
    if (source) return uiText(
      "في جدول " + source.name + "، دور على صف " + rowName + " واقرأ " + field + ". اكتب القيمة فقط في الخانة.",
      "In " + source.name + ", find the row for " + rowName + " and read " + field + ". Type only that value."
    );
    return uiText("بص على الصف المظلّل في جدول الناتج. اكتب قيمة العمود " + field + " بس في الخانة.",
      "Use the highlighted row in the result table. Type only the value for " + field + ".");
  }
  if (scene.focus) return text(scene.focus);
  if (scene.kind === "choice") return uiText("اقرأ السؤال والبيانات، واضغط على اختيار واحد.", "Read the question and the data, then select one answer.");
  if (scene.kind === "cell") return uiText("اكتب قيمة واحدة في الخانة، واضغط «تحقّق».", "Type a single value in the field and select Check.");
  if (scene.kind === "sql") return uiText("اكتب أمر SQL واحد هنا، واضغط «جرّب في SQLite».", "Enter one SQL statement here, then select Run in SQLite.");
  return "";
}

function guideChoices(scene, answer, stage, outcome) {
  const field = scene.field ? text(scene.field) : labelFor(scene.clause);
  const source = scene.tables.find(table => table.marks?.length) || scene.tables[0];
  const activeColumn = source?.marks?.[0]?.[1];
  const focus = taskFocus(scene, answer);
  const question = activeField(scene, answer);
  const pointer = activeColumn ? uiText("ابدأ من خانة " + activeColumn + " في " + labelFor(source.name) + ".", "Start with the " + activeColumn + " cell in " + labelFor(source.name) + ".")
    : uiText("اقرأ السؤال مرة تانية وركّز على " + field + ".", "Read the question again and focus on " + field + ".");
  const hint = scene.hint ? text(scene.hint) : (focus || pointer);
  const detail = scene.detail ? text(scene.detail) : pointer + " " + (focus || question);
  const pending = scene.kind === "predict" && predictionCell(scene, answer);
  if (pending) return [focus, question + " " + focus, stage > 1 ? hint + " " + focus : focus];
  if (outcome === "clarify") return [question + " " + focus, focus + " " + hint, focus + " " + detail];
  if (outcome === "retry" && scene.retry) return [text(scene.retry), hint, detail];
  if (stage > 1) return [hint + " " + detail, detail + " " + question, hint + " " + focus];
  return [hint, scene.hint ? question + " " + hint : pointer, hint + " " + focus];
}

function help(stage, outcome, attempt, requested = false) {
  const scene = currentScene();
  const answer = currentAnswer();
  const here = session;
  const selection = ++version;
  const options = guideChoices(scene, answer, stage, outcome);
  const helpText = body.querySelector("[data-db-help]");
  const modelNotice = body.querySelector("[data-db-coach-status]");
  const editing = body.querySelector("#databaseAttempt");
  if (!helpText || !modelNotice) return;
  if (requested) record("hint", null, stage);
  if (requested || localTutor.enabled || outcome === "clarify") helpText.textContent = options[0];
  modelNotice.textContent = "";
  if (!localTutor.enabled || localTutor.state === "failed") return;
  if (requested) modelNotice.textContent = localTutor.state === "ready"
    ? uiText("المدرّب المحلي بيراجع السؤال…", "The local coach is reviewing the question…")
    : uiText("النموذج المحلي بيتجهّز. تقدر تستخدم التلميح الظاهر.", "The local model is getting ready. You can use the hint shown above.");
  const visible = scene.tables.slice(0, 2).map(table => ({
    table: labelFor(table.name), columns: table.columns.slice(0, 8).map(labelFor),
    rows: table.rows.slice(0, 4).map(row => row.map(labelFor)), highlighted: table.marks || []
  }));
  const validated = ["correct", "partial", "clarify", "retry", "order", "extra"].includes(outcome) ? outcome : "help";
  const full = answer.state === "correct" || answer.state === "solution";
  const resultDraft = scene.kind === "predict" && !full ? databaseResultDraft(scene, answer) : null;
  void localTutor.assess({
    track: "database",
    concept: here.plan.lesson.title,
    purpose: requested ? "hint" : "explain",
    options, stage, diagnostic: validated,
    databaseScene: {
      lessonId: here.plan.lesson.id,
      sceneId: scene.id,
      template: scene.full ? scene.kind === "predict" ? "predict-result" : "read-query"
        : scene.kind === "sql" ? "write-sql" : scene.kind === "cell" ? "fill-cell"
          : scene.id === "foundation" ? "foundation" : "track-operation",
      question: activeField(scene, answer), focus: taskFocus(scene, answer),
      example: scene.context ? text(scene.context) : undefined,
      hintStage: stage, language: document.documentElement.lang,
      activeLine: scene.showLineAfter && !full ? "" : (scene.line || "").slice(0, 280),
      task: scene.kind,
      visible,
      attempt: String(attempt ?? editing?.value ?? answer.draft).slice(0, 320),
      validation: validated,
      confirmedCells: answer.cells,
      knownShape: answer.shaped,
      resultDraft: resultDraft ? { columns: resultDraft.columns, rows: resultDraft.rows.slice(0, 4), empty: resultDraft.empty } : null,
      confirmedEffect: full && scene.after ? { headings: scene.after.columns, rows: scene.after.rows.slice(0, 2) } : null
    }
  }, { current: () => session === here && !context?.showOriginal && version === selection && host.isConnected }).then(choice => {
    if (session !== here || version !== selection) return;
    if (choice === null) {
      modelNotice.textContent = "";
      return;
    }
    helpText.textContent = options[choice];
    modelNotice.textContent = uiText("توجيه مختار بالنموذج المحلي", "Guidance selected by the local model");
  });
}

async function submit(attempt) {
  const here = session;
  if (here.busy) return;
  const scene = currentScene();
  const answer = currentAnswer();
  if (isDatabaseSceneVerified(answer)) return;
  let outcome;
  if (scene.kind === "sql") {
    // Natural-language requests for help remain help in the SQL editor.
    const direct = evaluateDatabaseAnswer(scene, attempt);
    if (direct.status === "clarify") outcome = direct;
    else {
      const controller = new AbortController();
      here.busy = controller;
      render(uiText("جاري تجربة الاستعلام في SQLite…", "Running the statement in SQLite…"));
      const result = await evaluateDatabaseSql(here.plan, scene, String(attempt), here.runners.sql, controller.signal).catch(() => null);
      if (session !== here || here.busy !== controller) return;
      here.busy = null;
      outcome = result?.code ? { status: "correct" } : {
        status: "retry", errorType: result?.diagnostic ? (/no such (?:column|table)/i.test(result.diagnostic) ? "name" : "syntax") : "output",
        feedback: result?.error, diagnostic: result?.diagnostic, result: result?.result
      };
    }
  } else outcome = evaluateDatabaseAnswer(scene, attempt, answer);
  if (outcome.cells) answer.cells = outcome.cells;
  if (outcome.shaped) answer.shaped = true;
  if (outcome.status === "partial") answer.draft = "";
  if (outcome.status === "correct") answer.state = "correct";
  save();
  record(scene.kind === "predict" ? "prediction" : "attempt", outcome);
  if (outcome.status === "correct") {
    celebrateCorrect({ track: "database", lessonId: here.plan.lesson.legacyId, stepId: "visual-" + scene.id }, "attempt");
  }
  const fallback = outcome.feedback ? text(outcome.feedback)
    : outcome.status === "retry" && scene.retry ? text(scene.retry) : text(focusCopy[outcome.status]);
  render(fallback, outcome);
  if (outcome.status === "correct") body.querySelector("[data-db-next]")?.focus({ preventScroll: true });
  else if (outcome.status === "partial") body.querySelector("#databaseAttempt")?.focus({ preventScroll: true });
  if (outcome.status !== "correct") help(1, outcome.status, attempt);
}

function move(offset) {
  session.record.cursor += offset;
  session.hintStage = 0;
  version++;
  save();
  render();
  body.querySelector("#databaseQuestion")?.focus({ preventScroll: true });
}

function showSolution() {
  const scene = currentScene();
  const answer = currentAnswer();
  if (session.busy || answer.state) return;
  answer.state = "solution";
  version++;
  record("hint", null, 3);
  save();
  render(text(focusCopy.solution), { status: "solution" });
  if (scene.kind !== "sql") {
    const more = session.record.cursor + 1 < session.plan.scenes.length;
    const verification = databaseLessonVerification(session.plan, session.record);
    const target = more || context.completed || verification.verified ? "[data-db-next]" : "[data-db-retry]";
    body.querySelector(target)?.focus({ preventScroll: true });
  }
}

function retryScene() {
  const answer = currentAnswer();
  if (session.busy || isDatabaseSceneVerified(answer)) return;
  answer.state = "";
  session.hintStage = 0;
  version++;
  save();
  render();
  body.querySelector("#databaseAttempt, .db-choices button")?.focus({ preventScroll: true });
}

function renderFeedback(active, diagnostic) {
  const status = node("p", active || "", "db-feedback");
  status.setAttribute("role", "status");
  return diagnostic ? [status, disclosure(uiText("رسالة SQLite", "SQLite message"), codeBlock(diagnostic))] : [status];
}

function render(message = "", outcome = {}) {
  if (!session?.plan) return;
  const scene = currentScene();
  const answer = currentAnswer();
  const plan = session.plan;
  const done = Boolean(answer.state);
  const busy = Boolean(session.busy);
  const cursor = session.record.cursor;
  const verification = databaseLessonVerification(plan, session.record);
  const panel = node("div", "", "db-active-scene");
  const heading = node("div", "", "db-scene-heading");
  const title = node("h4", activeField(scene, answer));
  title.id = "databaseQuestion";
  title.tabIndex = -1;
  const stepCount = node("span", uiText("لقطة " + uiNumber(cursor + 1) + " من " + uiNumber(plan.scenes.length),
    "Scene " + (cursor + 1) + " of " + plan.scenes.length), "db-scene-count");
  heading.append(node("bdi", labelFor(scene.clause), "db-clause"), stepCount);
  panel.append(heading);
  if (scene.context) panel.append(node("p", text(scene.context), "db-example-context"));
  panel.append(title);
  const focus = !done && taskFocus(scene, answer);
  if (focus) {
    const instruction = node("p", focus, "db-task-focus");
    instruction.id = "databaseInstructions";
    panel.append(instruction);
  }
  const workspace = node("div", "", "db-data-grid");
  for (const table of scene.tables) workspace.append(showTable(table));
  if (["predict", "sql"].includes(scene.kind) && !done) {
    const draft = databaseResultDraft(scene, answer);
    workspace.append(showTable({ ...draft, waiting: !draft.rows.length }));
  }
  if (workspace.childElementCount) panel.append(workspace);
  if (scene.full) panel.append(codeBlock(plan.binding.sql, scene.line, true));
  else if (scene.line && (!scene.showLineAfter || done)) panel.append(codeBlock(scene.line));
  if (scene.note) panel.append(node("p", Array.isArray(scene.note) ? text(scene.note) : scene.note, "db-caption"));

  if (!done && scene.options) {
    const group = node("div", "", "db-choices");
    for (const [index, option] of scene.options.entries()) group.append(button(text(option), () => void submit(index)));
    panel.append(group);
  }
  if (!done && (scene.kind !== "choice" || scene.acceptText)) {
    const form = node("form", "", "db-attempt-form");
    const pending = scene.kind === "predict" ? predictionCell(scene, answer) : null;
    const label = node("label", pending ? scene.expected.columns[pending.columnIndex] : scene.field ? text(scene.field) : uiText("محاولتك", "Your attempt"));
    label.htmlFor = "databaseAttempt";
    const input = node(scene.kind === "cell" || pending ? "input" : "textarea");
    input.id = "databaseAttempt";
    input.dir = scene.kind === "sql" ? "ltr" : "auto";
    input.lang = scene.kind === "sql" ? "en" : document.documentElement.lang;
    input.spellcheck = false;
    input.autocomplete = "off";
    input.maxLength = practiceInputLimit;
    input.required = true;
    input.rows = scene.kind === "sql" ? 4 : 2;
    if (focus) input.setAttribute("aria-describedby", "databaseInstructions");
    if (pending) input.placeholder = uiText("اكتب قيمة واحدة", "Enter one value");
    else if (scene.kind === "predict") input.placeholder = scene.expected.columns.map(column => "[" + column + "]").join(" | ");
    input.value = answer.draft;
    input.readOnly = busy;
    input.addEventListener("input", () => {
      version++;
      model.textContent = "";
      answer.draft = input.value;
      save();
    });
    const run = node("button", scene.kind === "sql" ? uiText("جرّب في SQLite", "Run in SQLite") : uiText("تحقّق", "Check"), "cta");
    run.type = "submit";
    run.disabled = busy;
    const actions = node("div", "", "db-form-actions");
    actions.append(run);
    if (scene.starter && !answer.scaffold) {
      const scaffold = button(uiText("ساعدني بالهيكل", "Show a scaffold"), () => {
        if (!answer.draft.trim()) answer.draft = scene.starter;
        answer.scaffold = true;
        save();
        render();
        body.querySelector("#databaseAttempt")?.focus();
      });
      scaffold.disabled = busy;
      actions.append(scaffold);
    }
    form.append(label, input, actions);
    if (answer.scaffold && answer.draft !== scene.starter) form.append(disclosure(uiText("هيكل الاستعلام", "Query scaffold"), codeBlock(scene.starter)));
    form.addEventListener("submit", event => { event.preventDefault(); void submit(input.value.trim()); });
    panel.append(form);
  }
  panel.append(...renderFeedback(message || (done ? text(focusCopy[answer.state]) : ""), outcome.diagnostic));
  if (outcome.result?.columns && !done) panel.append(showTable({ ...outcome.result, name: uiText("ناتج محاولتك", "Your query result") }));
  if (done) {
    if (answer.state === "solution") {
      if (scene.solution) panel.append(codeBlock(scene.solution));
      else if (scene.options) panel.append(node("p", text(scene.options[scene.correct]), "db-solved-value"));
      else if (scene.kind === "cell") panel.append(node("bdi", scene.expected ?? "NULL", "db-solved-value"));
    }
    if (scene.after) {
      panel.append(node("h5", uiText("نتيجة الخطوة", "Result of this step"), "db-result-heading"), showTable(scene.after));
    }
    const last = cursor === plan.scenes.length - 1;
    if (last && verification.verified) {
      const recap = node("section", "", "db-recap");
      const title = node("h5", uiText("ملخّص المثال", "Example recap"));
      const description = node("p", text(plan.recap));
      recap.append(title, description);
      panel.append(recap);
    } else {
      if (scene.effect) panel.append(node("p", text(scene.effect), "db-step-effect"));
      if (last && !context.completed && !verification.verified) {
        const notice = node("section", "", "db-unverified-notice");
        notice.setAttribute("role", "status");
        notice.dataset.dbUnverifiedNotice = "";
        const noticeTitle = node("h5", uiText("إكمال الدرس لسه محتاج تحقق", "Lesson completion is not verified yet"));
        const noticeCopy = node("p", verification.unverifiedCount === 1 && answer.state === "solution"
          ? uiText(
            "شاهدت حل اللقطة دي بدون التحقق من إجابتك. اضغط «حاول تحل اللقطة» وحلّها بنفسك عشان تقدر تحفظ إكمال الدرس.",
            "You viewed the solution for this scene without passing verification. Select “Try solving this scene” and pass verification to save lesson completion."
          )
          : uiText(
            "اطّلعت على الحل في " + uiNumber(verification.unverifiedCount) + (verification.unverifiedCount === 1 ? " لقطة" : " لقطات") + " بدون التحقق من إجابتك. لحفظ إكمال الدرس، ارجع وحلّ كل لقطة بنفسك عبر زر التحقق أو التشغيل.",
            "You viewed the solution for " + verification.unverifiedCount + (verification.unverifiedCount === 1 ? " scene" : " scenes") + " without passing verification. Go back and solve every scene with Check or Run to save lesson completion."
          ));
        notice.append(noticeTitle, noticeCopy);
        panel.append(notice);
      }
    }
  }
  const helpers = node("div", "", "db-help-actions");
  if (!done && !busy) {
    const hint = button(uiText("تلميح", "Hint"), () => {
      session.hintStage = 1;
      hint.hidden = true;
      more.hidden = false;
      help(1, "hint", undefined, true);
    });
    const more = button(uiText("تلميح أوضح", "More specific hint"), () => help(2, "hint", undefined, true));
    hint.hidden = session.hintStage > 0;
    more.hidden = session.hintStage === 0;
    helpers.append(hint, more, button(uiText("مش فاهم المطلوب", "Clarify the task"), () => help(1, "clarify", undefined, true)),
      button(uiText("شوف الحل", "View solution"), showSolution));
  }
  const guidance = node("p", "", "db-help");
  guidance.dataset.dbHelp = "";
  guidance.setAttribute("aria-live", "polite");
  const model = node("small", "", "db-caption");
  model.dataset.dbCoachStatus = "";
  if (!localTutor.enabled && !done) helpers.append(button(uiText("فعّل المدرّب المحلي", "Enable the local coach"), () => document.getElementById("localTutorToggle")?.click()));
  panel.append(helpers, guidance, model);
  const sources = plan.binding.fixture.tables.map(table => showTable(table));
  if (sources.length) {
    const sourceBox = disclosure(uiText("كل بيانات المصدر", "All source data"), ...sources);
    if (scene.kind === "predict" && !done) sourceBox.open = true;
    panel.append(sourceBox);
  }
  const linkSource = node("p", text(plan.binding.source), "db-caption");
  if (plan.binding.labId) {
    const link = node("a", uiText("افتح التمرين المرتبط", "Open the related exercise"));
    link.href = "#practice/sql/" + plan.binding.labId;
    linkSource.append(" ", link);
  }
  panel.append(linkSource);
  const nav = node("nav", "", "db-scene-nav");
  if (cursor > 0 && !busy) nav.append(button(uiText("اللقطة السابقة", "Previous scene"), () => move(-1)));
  if (answer.state === "solution" && !busy) {
    const retry = button(uiText("حاول تحل اللقطة", "Try solving this scene"), retryScene);
    retry.dataset.dbRetry = "";
    nav.append(retry);
  }
  if (done) {
    const more = cursor + 1 < plan.scenes.length;
    const complete = () => {
      if (!databaseLessonVerification(plan, session.record).verified) return;
      context.complete();
    };
    if (!more && !context.completed && !verification.verified && verification.firstUnverifiedIndex >= 0 && verification.firstUnverifiedIndex !== cursor) {
      const review = button(uiText("ارجع لأول لقطة غير محققة", "Go to unverified scene"), () => {
        session.record.cursor = verification.firstUnverifiedIndex;
        session.hintStage = 0;
        version++;
        save();
        render();
        body.querySelector("#databaseQuestion")?.focus({ preventScroll: true });
      });
      review.dataset.dbReviewUnverified = "";
      nav.append(review);
    }
    const title = more ? uiText("اللقطة التالية", "Next scene")
      : context.completed ? context.hasNext ? uiText("الدرس التالي", "Next lesson") : uiText("خريطة المسار", "Course roadmap")
        : uiText("احفظ إكمال الدرس", "Save lesson completion");
    const next = button(title, more ? () => move(1) : context.completed ? context.next : complete, "cta");
    next.dataset.dbNext = "";
    if (!more && !context.completed && !verification.verified) {
      next.disabled = true;
      next.setAttribute("aria-disabled", "true");
    }
    nav.append(next);
  }
  panel.append(nav);
  body.replaceChildren(panel);
}

function present() {
  const showing = Boolean(session && !context?.showOriginal);
  article.dataset.databaseMode = showing ? "scene" : "original";
  host.hidden = !session;
  body.hidden = !showing;
  original.textContent = session?.error ? uiText("أعد تحميل اللقطات", "Retry loading the scenes")
    : showing ? uiText("الشرح والتمرين الأصلي", "Original lesson and exercise") : uiText("ارجع للقطات البيانات", "Return to the data scenes");
  original.setAttribute("aria-expanded", String(!showing));
}

function cancel() {
  version++;
  session?.busy?.abort();
  session?.runners.stop();
  session = null;
  present();
}

function show(next) {
  const view = document.documentElement.dataset.learningView;
  const visible = view === "lesson" && !["#angular", "#csharp"].includes(location.hash);
  const binding = next?.lesson && databaseLessonBinding(next.lesson);
  if (!binding || !visible) { context = next; cancel(); return; }
  if (session?.lessonId === next.lesson.id && session.learner === activeLearner()) {
    const needsRender = context?.completed !== next.completed;
    context = { ...next, showOriginal: context?.showOriginal };
    if (needsRender) render();
    present();
    return;
  }
  cancel();
  host.querySelector("[data-db-load-error]")?.remove();
  context = next;
  const current = { lessonId: next.lesson.id, learner: activeLearner(), runners: createPracticeRunners(), hintStage: 0 };
  session = current;
  body.replaceChildren(node("p", uiText("بنجهّز لقطة البيانات…", "Preparing the data scene…"), "db-caption"));
  present();
  void prepareDatabaseLesson(next.lesson, current.runners.sql).then(plan => {
    if (session !== current) return;
    if (!plan) { cancel(); return; }
    current.plan = plan;
    current.record = restore(plan, current.learner);
    render();
  }).catch(() => {
    if (session !== current) return;
    current.error = true;
    context.showOriginal = true;
    present();
    const notice = node("p", uiText("تعذّر تحميل لقطة البيانات. الشرح والتمرين متاحين هنا.", "The data scene could not load. The lesson and exercise are available here."), "db-caption");
    notice.dataset.dbLoadError = "";
    host.append(notice);
  });
}

original.addEventListener("click", () => {
  if (!session) return;
  if (session.error) {
    const retry = { ...context, showOriginal: false };
    cancel();
    show(retry);
    return;
  }
  version++;
  context.showOriginal = !context.showOriginal;
  present();
  if (!context.showOriginal) body.querySelector("#databaseQuestion")?.focus({ preventScroll: true });
});
window.LearnStepDatabaseLesson = { show };
window.addEventListener("steplearn:viewchange", () => show(context));
window.refreshLearnStepDatabaseLesson?.();
