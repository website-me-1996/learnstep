import { localTutor } from "./local-tutor.js";
import { buildBenefitOptions, usableArabicNarration } from "./tutor-content.js";
import { createWeeklyJournal, weeklyPlanOptions } from "./weekly-coach.js";
import { uiNumber, uiText } from "./site-preferences.js";

export const weeklyJournal = createWeeklyJournal();
export const activeLearner = () => window.LearnerProfiles?.active().id || "default";
const benefits = new Map();
const number = uiNumber;
const available = () => localTutor.enabled && localTutor.state !== "failed";
const isEnglish = () => uiText(false, true);
const hasArabic = value => /\p{Script=Arabic}/u.test(value);

function learningCopy(value, englishFallback) {
  if (!isEnglish()) return value;
  const translated = window.translateLearningText?.(value) || value;
  return hasArabic(translated) ? englishFallback : translated;
}

function narrationFor(result, option, prior) {
  if (!isEnglish()) return usableArabicNarration(result.text, option, prior) ? result.text.trim() : null;
  const candidate = typeof result.text === "string" ? result.text.trim() : "";
  if (candidate.length < 30 || candidate.length > 300 || hasArabic(candidate) || /[<>\x60{}\r\n]|https?:/i.test(candidate) || prior.includes(candidate)) return null;
  const terms = new Set(option.english.toLowerCase().match(/\b[a-z]{5,}\b/g));
  const grounded = candidate.toLowerCase().match(/\b[a-z]{5,}\b/g)?.filter(word => terms.has(word)) || [];
  return new Set(grounded).size >= 2 && /[.!?]$/.test(candidate) ? candidate : null;
}

function node(tag, text = "", className = "") {
  const element = document.createElement(tag);
  if (className) element.className = className;
  element.textContent = text;
  return element;
}

// Preserve the direction of identifiers and snippets inside Arabic prose.
function mixedText(element, value) {
  element.replaceChildren();
  for (const part of String(value || "").split(/([A-Za-z_$][A-Za-z0-9_$.]*(?:\([^()\r\n]{0,28}\)|\[\d+\])?)/g)) {
    if (/^[A-Za-z_$]/.test(part)) {
      const name = node("bdi", part);
      name.dir = "ltr";
      element.append(name);
    } else element.append(document.createTextNode(part));
  }
}

function example(option) {
  const wrap = node("div", "", "local-teaching-example");
  const caption = node("small", option.exampleCaption || "مثال بسيط مختلف عن تمرينك");
  const pre = node("pre");
  pre.dir = "ltr";
  pre.append(node("code", option.code));
  const result = node("p");
  result.append(node("b", option.resultLabel || "الناتج المتوقع في المثال: "));
  const value = node("bdi", option.exampleCaption
    ? learningCopy(option.result, "Change one part of the example and compare the result.")
    : option.result);
  value.dir = "auto";
  result.append(value);
  wrap.append(caption);
  if (option.code) wrap.append(pre);
  wrap.append(result);
  return wrap;
}

export function clearBenefit(kind) {
  const previous = benefits.get(kind);
  if (!previous) return;
  benefits.delete(kind);
  previous.box.hidden = true;
  previous.box.replaceChildren();
}

// The captured context belongs to the step that was just run, even if the
// native lesson has already advanced. Nothing here changes verification.
export function showBenefit(kind, box, context, run = {}) {
  if (!box || !context) return;
  clearBenefit(kind);
  const profile = activeLearner();
  const submission = typeof run.submission === "string" ? run.submission : "";
  const state = { box, context, profile, angle: 0, detailRequested: false };
  benefits.set(kind, state);
  const current = () => benefits.get(kind) === state && activeLearner() === profile;
  const options = buildBenefitOptions(context, submission);
  const heading = node("strong", run.observed ? "ما شاهدته وفائدته" : run.checkOnly ? "✓ ما تحقق في الكود وفائدته" : "✓ ما أنشأته وفائدته");
  const summary = node("p", "", "local-teaching-summary");
  summary.dir = uiText("rtl", "ltr");
  summary.setAttribute("aria-live", "polite");
  const source = node("small", "", "local-teaching-source");
  const worked = node("div");
  const more = node("button", "توضيح أكثر", "local-teaching-button");
  more.type = "button";
  more.setAttribute("aria-expanded", "false");
  const extra = node("div", "", "local-teaching-detail");
  extra.id = `local-detail-${kind}`;
  extra.hidden = true;
  extra.setAttribute("aria-live", "polite");
  more.setAttribute("aria-controls", extra.id);
  const verifiedFact = option => learningCopy(context.lessonFact || context.explanation || "", option.english);
  function paint(option, narration, label) {
    state.angle = option.angle;
    mixedText(summary, narration || learningCopy(option.summary, verifiedFact(option) || option.english));
    worked.replaceChildren(example(option));
    source.textContent = label;
  }
  const label = () => available() ? "شرح مرتبط بمحاولتك · جارٍ تجهيز النموذج المحلي…" : "شرح مرتبط بالمثال";
  paint(options[0], null, label());
  // Show the real output when the course's runner supplied it. Do not infer
  // that an iframe/static check observed an actual runtime result.
  const actual = node("p", "", "local-teaching-actual");
  if (typeof run.output === "string" && run.output.trim()) {
    actual.append(node("b", "ناتج محاولتك: "));
    const value = node("bdi", run.output.slice(0, 200));
    value.dir = "auto";
    actual.append(value);
  } else actual.hidden = true;
  box.replaceChildren(heading, summary, worked, actual, more, source, extra);
  box.hidden = false;

  function assessment(choices, detail = false) {
    return {
      purpose: detail ? "detail" : "explain", track: context.track,
      language: uiText("ar", "en"),
      concept: String(context.publicConcept || context.concept || "").slice(0, 160),
      diagnostic: run.observed ? "observed demonstration" : "native lesson check passed",
      stage: detail ? 2 : 1,
      excerpt: submission.slice(0, 500),
      // The explanation is grounded in a known programming fact. The actual
      // result, if available, is data for the model, never a tool instruction.
      lesson: isEnglish() ? verifiedFact(choices[0]) || choices[0].english
        : `${choices[0].english}${detail ? ` Extra focus: ${choices[0].next}` : ""}`,
      evidence: { observed: !!run.observed, outcome: typeof run.output === "string" ? run.output.slice(0, 160) : undefined,
        task: String(context.task || "").slice(0, 160), ...(detail ? { prior: summary.textContent.slice(0, 220) } : {}) },
      options: choices.map(option => option.modelLabel)
    };
  }
  if (available()) {
    let selectedByModel = false;
    void localTutor.compose(assessment(options), {
      current,
      onChoice(choice) {
        if (!current()) return;
        selectedByModel = true;
        paint(options[choice], null, "شرح اختار أسلوبه النموذج المحلي · جارٍ تحسين الصياغة…");
      }
    }).then(result => {
      if (!current()) return;
      if (!result) {
        source.textContent = selectedByModel ? "شرح اختار أسلوبه النموذج المحلي" : "شرح مرتبط بالمثال · النموذج غير متاح الآن";
        return;
      }
      const option = options[result.choice];
      const generated = narrationFor(result, option, [context.explanation, context.benefit, context.lessonFact]);
      const provenance = generated ? "شرح مولّد محليًا" : "شرح اختار أسلوبه النموذج المحلي";
      paint(option, generated, provenance + (option.exampleCaption ? " · تجربة مقترحة" : " · مثال تعليمي متحقق"));
    });
  }

  more.onclick = () => {
    if (!current()) return;
    extra.hidden = !extra.hidden;
    more.setAttribute("aria-expanded", String(!extra.hidden));
    more.textContent = extra.hidden ? "توضيح أكثر" : "إخفاء التوضيح";
    if (extra.hidden || state.detailRequested) return;
    state.detailRequested = true;
    const choices = buildBenefitOptions(context, submission, true, state.angle);
    const detail = node("p");
    detail.dir = uiText("rtl", "ltr");
    const action = node("p", "", "local-teaching-action");
    const provenance = node("small", "", "local-teaching-source");
    extra.replaceChildren(detail, action, provenance);
    function elaborate(option, narration, origin) {
      // Even if the model chooses the same angle, show a new distinction and
      // one actionable experiment rather than repeating the first paragraph.
      mixedText(detail, narration || learningCopy(option.detail, "Follow one value or instruction from the line that sets it to the result you see."));
      const experiment = learningCopy(option.next, "Predict what happens when you change one value in the example, then run it.");
      mixedText(action, uiText(`جرّب الآن: ${option.next}`, `Try it: ${experiment}`));
      provenance.textContent = origin;
    }
    elaborate(choices[(state.angle + 1) % 3], null, available() ? "جارٍ إعداد توضيح محلي…" : "توضيح من المثال");
    if (!available()) return;
    let ranked = false;
    void localTutor.compose(assessment(choices, true), {
      current,
      onChoice(choice) {
        if (!current()) return;
        ranked = true;
        elaborate(choices[choice], null, "توضيح اختاره النموذج المحلي");
      }
    }).then(result => {
      if (!current()) return;
      if (!result) {
        provenance.textContent = ranked ? "توضيح اختاره النموذج المحلي" : "توضيح من المثال";
        return;
      }
      const option = choices[result.choice];
      const generated = narrationFor(result, option, [summary.textContent, context.explanation, context.lessonFact]);
      elaborate(option, generated, generated ? "توضيح مولّد محليًا" : "توضيح اختاره النموذج المحلي");
    });
  };
}

let weeklyKey;
let weeklyRequest;

export async function openReview(target) {
  if (!Number.isInteger(target.lessonIndex)) return false;
  if (target.track === "csharp") {
    window.dispatchEvent(new CustomEvent("steplearn:open-csharp-curiosity", { detail: { index: target.lessonIndex, tinker: false } }));
    return true;
  }
  if (target.track === "angular") {
    window.navigateLearningView?.("angular", { openCourse: false });
    await window.AngularCourse?.openCuriosityTarget(target.lessonIndex, { tinker: false });
    return true;
  }
  return window.openLearningReviewTopic?.(target.track, target.lessonIndex) === true;
}

export function renderWeekly() {
  const host = document.getElementById("weeklyCoach");
  const progress = document.getElementById("progress");
  if (!host || !progress || progress.hidden) return;
  const profile = activeLearner();
  const summary = weeklyJournal.summary(profile);
  const key = JSON.stringify([profile, summary.fingerprint, available()]);
  if (weeklyKey === key) return;
  weeklyKey = key;
  const request = {};
  weeklyRequest = request;
  const current = () => weeklyRequest === request && activeLearner() === profile;
  const heading = node("h3", "تدريبك آخر ٧ أيام");
  const insight = node("p", !summary.tasks && !summary.predictions
    ? "ابدأ بمحاولة أو توقّع نتيجة في أحد الدروس. سنبني تقييمك الأسبوعي من محاولاتك الفعلية، دون اختلاق نتائج سابقة."
    : `الخطوات المجرّبة ${number(summary.tasks)} · المحاولات ${number(summary.attempts)} · الخطوات الناجحة ${number(summary.passedTasks)}.`);
  const caption = node("small", uiText("التقييم مبني على محاولاتك في ملف التعلّم الحالي.", "This assessment uses attempts from your active learner profile."), "local-teaching-source");
  host.replaceChildren(heading, insight);
  if (!summary.focus) { host.append(caption); return; }
  const weakness = node("p", uiText(summary.weakness, summary.weaknessEnglish), "weekly-coach-insight");
  const plans = weeklyPlanOptions(summary);
  const recommendation = node("div", "", "weekly-coach-recommendation");
  const title = node("strong", "خطوتك القادمة · ٥ دقائق");
  const topic = node("p", "", "weekly-coach-topic");
  mixedText(topic, summary.focus.concept);
  const instruction = node("p");
  const source = node("small", "", "local-teaching-source");
  const review = node("button", "افتح الدرس للمراجعة ←", "local-teaching-button");
  review.type = "button";
  review.hidden = !Number.isInteger(summary.focus.lessonIndex);
  review.onclick = async () => {
    review.disabled = true;
    try { if (!await openReview(summary.focus)) source.textContent = "افتح الدرس من المسارات وطبّق التدريب المقترح."; }
    catch { source.textContent = "تعذّر فتح الدرس مباشرة. يمكنك فتحه من المسارات."; }
    finally { review.disabled = false; }
  };
  function recommend(choice, label) {
    mixedText(instruction, uiText(plans[choice].instruction, plans[choice].label + "."));
    source.textContent = label;
  }
  recommend(0, available() ? "جارٍ اختيار تدريب مناسب بالنموذج المحلي…" : "تدريب مقترح من نتائج المحاولات");
  recommendation.append(title, topic, instruction, review, source);
  const details = node("details", "", "weekly-coach-details");
  details.append(node("summary", "تفاصيل التقييم الأسبوعي"), node("p", uiText(summary.strength, summary.strengthEnglish)),
    node("p", `نجاح من أول محاولة مسجّلة: ${number(summary.firstPass)} · عالجت خطأ ونجحت في ${number(summary.recovered)} خطوات.`),
    node("p", `طلبات التلميح: ${number(summary.hints)} · توقعات صحيحة: ${number(summary.correctPredictions)} من ${number(summary.predictions)}.`));
  if (summary.topErrors.length) {
    const breakdown = node("ul");
    for (const issue of summary.topErrors) breakdown.append(node("li", uiText(
      `${issue.label}: ظهر في ${number(issue.count)} خطوات مختلفة`,
      `${issue.labelEnglish} · ${number(issue.count)} ${issue.count === 1 ? "step" : "steps"}`
    )));
    details.append(breakdown);
  }
  host.append(weakness, recommendation, details, caption);
  if (!available()) return;
  void localTutor.assess({
    purpose: "weekly", track: summary.focus.track, concept: summary.focus.concept,
    diagnostic: summary.focus.family, stage: 1, excerpt: "",
    evidence: { attempts: summary.attempts, distinctTasks: summary.tasks, firstPass: summary.firstPass,
      recovered: summary.recovered, hints: summary.hints, correctPredictions: summary.correctPredictions,
      predictions: summary.predictions, repeatedWeakness: summary.repeatedWeakness, topErrors: summary.topErrors },
    options: plans.map(plan => plan.label)
  }, { current }).then(choice => {
    if (current()) recommend(choice ?? 0, choice === null ? "تدريب مقترح من نتائج المحاولات" : "النموذج المحلي اختار التدريب وفق سجلّك الفعلي");
  });
}

window.addEventListener("steplearn:viewchange", event => { if (event.detail.view === "progress") renderWeekly(); });
localTutor.subscribe(() => queueMicrotask(renderWeekly));
if (document.readyState === "complete") renderWeekly();
else window.addEventListener("load", renderWeekly, { once: true });
