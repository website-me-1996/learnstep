import { createLearningAgents } from "./learning-agents.js";
import "./learning-agent-ui.css";
import { localTutor } from "./local-tutor.js";
import { hintOptions, teachingFact } from "./tutor-content.js";
import { activeLearner, weeklyJournal, renderWeekly, showBenefit, clearBenefit } from "./local-teaching-ui.js";
import { celebrateCorrect } from "./learner-rewards.js";
import { uiText } from "./site-preferences.js";

const agents = createLearningAgents();
const sessions = new Map();
// Persist only the line and a draft fingerprint for profile changes, which
// reload the page. The excerpt is read from the existing learner draft.
const diagnosticStorageKey = "learnstep-agent-diagnostic-lines-v1";
const recentDiagnostics = new Map();
try {
  const entries = JSON.parse(sessionStorage.getItem(diagnosticStorageKey) || "[]");
  if (Array.isArray(entries)) for (const [key, value] of entries.slice(-120)) {
    if (typeof key === "string" && Number.isInteger(value?.line) && typeof value?.fingerprint === "string") recentDiagnostics.set(key, value);
  }
} catch {}
const diagnosticKey = session => JSON.stringify([activeLearner(), session.key]);
function fingerprint(source) {
  let hash = 2166136261;
  for (let i = 0; i < source.length; i++) hash = Math.imul(hash ^ source.charCodeAt(i), 16777619);
  return source.length + ":" + (hash >>> 0);
}
function rememberDiagnostic(session, detail) {
  const key = diagnosticKey(session);
  recentDiagnostics.delete(key);
  if (Number.isInteger(detail?.line) && detail.line > 0) {
    const source = String(session.context.getSubmission?.() || "");
    recentDiagnostics.set(key, { line: detail.line, fingerprint: fingerprint(source) });
    if (recentDiagnostics.size > 120) recentDiagnostics.delete(recentDiagnostics.keys().next().value);
  }
  try { sessionStorage.setItem(diagnosticStorageKey, JSON.stringify([...recentDiagnostics])); } catch {}
}
function restoredDiagnostic(session) {
  const detail = recentDiagnostics.get(diagnosticKey(session));
  if (!detail) return null;
  const source = String(session.context.getSubmission?.() || "");
  if (fingerprint(source) !== detail.fingerprint) return null;
  return { line: detail.line, snippet: (source.split("\n")[detail.line - 1] || "").trim().slice(0, 100) };
}
function formatDiagnostic(detail) {
  return detail ? uiText(`راجع السطر ${detail.line.toLocaleString("ar-EG")}${detail.snippet ? ": «" + detail.snippet + "»" : ""}.`,
    `Check line ${detail.line}${detail.snippet ? ': "' + detail.snippet + '"' : ""}.`) : "";
}
let modelRuntime;

const focusOptions = {
  empty: [
    ["Find the exercise location in the starter code", "حدّد موضع التمرين في المثال قبل كتابة أول سطر."],
    ["Start from a minimal piece of code", "ابدأ بأصغر جزء يحقق أثرًا مرئيًا، ثم شغّله."],
    ["Identify the value or element the exercise asks you to change", "اقرأ المطلوب وحدّد القيمة أو العنصر الذي ستبدأ به."]
  ],
  concept: [
    ["Predict the result of the alternative you chose", "تخيّل نتيجة الاختيار الذي جرّبته وقارنها بما تطلبه الخطوة."],
    ["Trace the rule in the shown example", "تتبّع قاعدة الدرس في المثال قبل اختيار إجابة جديدة."],
    ["Compare the key difference between the options", "قارن بين خيارين وحدّد الشرط المختلف بينهما."]
  ],
  syntax: [
    ["Check brackets, quotes and other matching delimiters", "افحص أزواج الأقواس وعلامات التنصيص في الجزء المعدّل."],
    ["Check the order of tokens on the failing statement", "اقرأ التعليمة كلمةً كلمة، وراجع ترتيب أجزائها."],
    ["Check where the command starts and ends compared with the example", "قارن بداية التعليمة ونهايتها بسطر مماثل في المثال."]
  ],
  scope: [
    ["Follow the definition through enclosing blocks", "تتبّع نطاق الاسم من موضع تعريفه حتى موضع استخدامه."],
    ["Look for a spelling or capitalization difference", "قارن كتابة الاسم عند التعريف والاستخدام، بما في ذلك حالة الأحرف."],
    ["Check the value type at its point of use", "تحقّق من نوع القيمة عند استخدامها في التعليمة."]
  ],
  output: [
    ["Compare the first different value in the expected and actual result", "حدّد أول فرق بين المطلوب والناتج، ثم تتبّع مصدره في المحرر."],
    ["Make one relevant change and inspect its visible effect", "عدّل قيمة واحدة مرتبطة بالمطلوب وراقب أثرها بعد التشغيل."],
    ["Check whether the required construct runs before the output is produced", "تحقّق من تنفيذ الجزء المطلوب قبل ظهور الناتج."]
  ]
};
const categoryFocus = {
  delimiter: "syntax", typo: "scope", name: "scope", type: "scope",
  unchanged: "output", incomplete: "output", runtime: "output",
  input: "output", unsupported: "syntax", limit: "output"
};

function paintFeedback(session) {
  const text = session.localStatus ?? session.baseFeedback ?? "";
  session.feedback.textContent = text;
  session.feedback.hidden = !text;
  session.feedback.toggleAttribute("data-agent-local", session.localStatus !== undefined);
}

function clearLocalFeedback(session) {
  if (session.pendingHintTarget) {
    session.pendingHintTarget.textContent = session.pendingHintFallback;
    session.pendingHintTarget = undefined;
    session.pendingHintFallback = undefined;
  }
  session.request = undefined;
  session.localStatus = undefined;
  paintFeedback(session);
}

function requestLocalFeedback(session, evaluation, submission, line, evidence = "") {
  if (!localTutor.enabled || localTutor.state === "failed") return;
  const request = {};
  session.request = request;
  session.localStatus = [evidence, uiText("جارٍ تحليل محاولتك على جهازك…", "Analyzing your attempt on your device…")].filter(Boolean).join(" ");
  paintFeedback(session);

  const { track, publicConcept, concept } = session.context;
  const kind = evaluation.errorType;
  const candidates = focusOptions[categoryFocus[kind] || kind] || focusOptions.output;
  const source = typeof submission === "string" ? submission : "";
  const lines = source.split("\n");
  const start = Number.isInteger(line) ? Math.max(0, line - 3) : 0;
  const nearby = lines.slice(start, start + 5).join("\n") || source;
  void localTutor.assess({
    purpose: "hint",
    track,
    concept: String(publicConcept || concept || "").slice(0, 130),
    diagnostic: evidence ? kind + ". " + evidence : kind,
    stage: evaluation.hintStage,
    excerpt: nearby.slice(0, 440),
    options: candidates.map(([description]) => description),
    lesson: teachingFact(session.context, source).english
  }, { current: () => session.request === request }).then(choice => {
    if (session.request !== request) return;
    if (choice === null) {
      clearLocalFeedback(session);
      return;
    }
    const location = evaluation.hintStage > 1 && Number.isInteger(line) && line > 0
      ? `راجع السطر ${line.toLocaleString("ar-EG")}. ` : "";
    const hint = candidates[choice][1];
    const englishLocation = location ? `Check line ${line}. ` : "";
    const advice = uiText(`تلميح النموذج المحلي. ${evaluation.category}. ${location}${hint}`,
      `On-device model hint. ${englishLocation}${candidates[choice][0]}.`);
    session.localStatus = [evidence, advice].filter(Boolean).join(" ");
    paintFeedback(session);
  });
}

function record(kind, context, data) {
  if (weeklyJournal.record(activeLearner(), context, kind, data)) window.dispatchEvent(new Event("steplearn:progress-saved"));
  renderWeekly();
}

function requestExplicitHint(kind, context, { target, hintText, stage, submission, diagnostic, reveal = false } = {}) {
  const session = sessions.get(kind);
  if (!session || session.key !== JSON.stringify([context.track, context.lessonId, context.stepId])) return;
  const profile = activeLearner();
  const tier = stage || Math.min(3, (session.hintStage || 0) + 1);
  session.hintStage = tier;
  record("hint", context, { stage: tier });
  const source = typeof submission === "string" ? submission : context.getSubmission?.() || "";
  const error = diagnostic || session.evaluation?.errorType;
  const specific = hintOptions(context, source, tier, error);
  const candidates = error && error !== "concept" && focusOptions[categoryFocus[error] || error]
    ? [specific[0], ...focusOptions[categoryFocus[error] || error].slice(0, 2)] : specific;
  const selected = candidates[Math.min(2, tier - 1)];
  const localizedHint = hintText && window.translateLearningText?.(hintText);
  const evidence = reveal ? "" : session.attemptEvidence || "";
  const advice = uiText(hintText || selected[1],
    reveal ? hintText || selected[0] : localizedHint && !/\p{Script=Arabic}/u.test(localizedHint) ? localizedHint : selected[0] + ".");
  const fallback = [evidence, advice].filter(Boolean).join(" ");
  clearLocalFeedback(session);
  const request = {};
  session.request = request;
  const current = () => sessions.get(kind) === session && session.request === request && activeLearner() === profile;
  function display(value, local = false) {
    if (!current()) return;
    if (target) {
      target.textContent = value;
      target.hidden = false;
    } else {
      session.baseFeedback = fallback;
      session.localStatus = local ? value : undefined;
      paintFeedback(session);
    }
  }
  display(fallback);
  // Revealing the official solution remains a deliberate native action.
  if (reveal || !localTutor.enabled || localTutor.state === "failed") return;
  if (target) {
    session.pendingHintTarget = target;
    session.pendingHintFallback = fallback;
    target.textContent = fallback + uiText("\nجارٍ تحسين التلميح محليًا…", "\nPreparing a hint on your device…");
  }
  else {
    session.localStatus = fallback + uiText(" · جارٍ تحسين التلميح محليًا…", " · Preparing a hint on your device…");
    paintFeedback(session);
  }
  void localTutor.assess({ purpose: "hint", track: context.track,
    concept: String(context.publicConcept || context.concept || "").slice(0, 130),
    diagnostic: error || "requested help", stage: tier, excerpt: String(source).slice(0, 440),
    lesson: teachingFact(context, source).english, options: candidates.map(([description]) => description)
  }, { current }).then(choice => {
    if (!current()) return;
    session.pendingHintTarget = undefined;
    session.pendingHintFallback = undefined;
    const local = choice === null ? fallback : [evidence, uiText(`تلميح النموذج المحلي. ${candidates[choice][1]}`,
      `On-device model hint. ${candidates[choice][0]}.`)].filter(Boolean).join(" ");
    display(local, choice !== null);
  });
}

localTutor.subscribe(() => {
  if (localTutor.enabled && localTutor.state !== "failed") return;
  for (const session of sessions.values()) clearLocalFeedback(session);
});

function make(tag, attribute, value) {
  const element = document.createElement(tag);
  element.setAttribute(attribute, "");
  element.textContent = value;
  return element;
}

function currentStep(kind, context) {
  const host = document.querySelector(`[data-learning-agent="${kind}"]`);
  if (!host) return;
  const key = JSON.stringify([context.track, context.lessonId, context.stepId]);
  let session = sessions.get(kind);
  if (session?.key !== key) {
    if (session) {
      session.request = undefined;
      session.pendingHintTarget = undefined;
      clearBenefit(kind);
    }
    const details = make("details", "data-agent-support", "");
    const summary = document.createElement("summary");
    summary.textContent = "مساعدة في هذه الخطوة";
    const level = make("p", "data-agent-level", "");
    const approach = make("p", "data-agent-approach", "");
    const visual = make("p", "data-agent-visual", "");
    const feedback = make("p", "data-agent-feedback", "");
    feedback.role = "status";
    const followup = make("button", "data-agent-followup", "");
    followup.type = "button";
    followup.onclick = () => sessions.get(kind)?.context.retry?.();
    const extra = make("button", "data-agent-model", "اطلب تشبيهًا للفكرة");
    extra.type = "button";
    extra.hidden = !modelRuntime?.modelConfigured();
    const extraResult = make("p", "data-agent-model-output", "");
    extraResult.role = "status";
    extra.onclick = async () => {
      extra.disabled = true;
      extraResult.textContent = "جارٍ طلب التشبيه…";
      try {
        const { track, publicConcept } = session.context;
        extraResult.textContent = await modelRuntime.getLessonCoaching({ track, concept: publicConcept });
      } catch {
        extraResult.textContent = "تعذّر الحصول على التشبيه. يمكنك متابعة التطبيق والمساعدة المتاحة هنا.";
      } finally {
        extra.disabled = false;
      }
    };
    details.append(summary, level, approach, visual, extra, extraResult);
    if (kind === "csharp") host.replaceChildren(feedback, followup, details);
    else {
      const hint = make("button", "data-agent-hint", "اطلب تلميحًا");
      hint.type = "button";
      hint.onclick = () => {
        const current = sessions.get(kind);
        if (current) requestExplicitHint(kind, current.context);
      };
      host.replaceChildren(feedback, followup, hint, details);
    }
    session = { key, context, host, level, approach, visual, feedback, followup, extra };
    sessions.set(kind, session);
  }
  session.context = context;
  session.extra.hidden = !context.publicConcept || !modelRuntime?.modelConfigured();
  host.hidden = false;
  return session;
}

// Keep a stable, local diagnosis even if the optional model chooses a new hint.
function buildReason(context) {
  const missing = context.missingPart?.();
  if (!missing) return "";
  if (context.track === "html") {
    if (/^<!doctype\b/i.test(missing)) {
      return uiText("راجع إعلان نوع المستند في أول الصفحة، قبل أي وسم. المتصفح بيستخدمه لتحديد طريقة عرض الصفحة.",
        "Check the document type declaration before the first tag. It tells the browser how to render the page.");
    }
    const tag = missing.match(/^<(\/?)([\w-]+)/);
    if (tag) {
      return tag[1] ? uiText("راجع مكان إغلاق العنصر " + tag[2] + ".", "Check where you close the " + tag[2] + " element.")
        : uiText("راجع وسم الفتح " + tag[2] + " وترتيبه في الصفحة.", "Check the opening " + tag[2] + " tag and its position.");
    }
  }
  const property = context.track === "css" && missing.match(/^([\w-]+)\s*:/);
  if (property) return uiText("راجع قيمة " + property[1] + " داخل القاعدة المطلوبة.", "Check " + property[1] + " in the requested rule.");
  const keyword = missing.match(/^(SELECT|FROM|WHERE|JOIN|GROUP BY|ORDER BY|const|let|function|if|for|return)\b/i);
  if (keyword) return uiText("راجع الجزء اللي بيبدأ بـ " + keyword[1] + " ومكانه.", "Check the position and content of the " + keyword[1] + " statement.");
  return "";
}

function paint(session, plan, verified = session?.context.verified) {
  if (!session) return;
  const { levelLabel, exercise, evaluation, next } = plan;
  session.evaluation = evaluation;
  session.level.textContent = levelLabel;
  session.approach.textContent = exercise.approach;
  session.visual.textContent = exercise.visual;
  session.attemptEvidence = evaluation?.passed === false
    ? [formatDiagnostic(restoredDiagnostic(session)), buildReason(session.context)].filter(Boolean).join(" ") : "";
  session.baseFeedback = evaluation && !evaluation.passed
    ? [session.attemptEvidence, `${evaluation.category}. ${evaluation.hint}`].filter(Boolean).join(" ")
    : evaluation?.passed && verified !== false ? next.label : "";
  paintFeedback(session);
  session.followup.hidden = !session.context.retry || !evaluation || evaluation.passed;
  session.followup.textContent = next.label;
}

window.StepLearnAgents = {
  show(kind, context) {
    agents.setProfile(window.LearnerProfiles?.active().id);
    paint(currentStep(kind, context), agents.plan(context));
  },
  hide(kind) {
    clearBenefit(kind);
    const session = sessions.get(kind);
    if (session) {
      clearLocalFeedback(session);
      session.host.hidden = true;
    }
  },
  localTutorEnabled() {
    return localTutor.enabled && localTutor.state !== "failed";
  },
  invalidateResult(kind) {
    clearBenefit(kind);
    const session = sessions.get(kind);
    if (!session) return;
    if (session.followup.hidden) session.baseFeedback = "";
    else if (session.attemptEvidence && session.evaluation) session.baseFeedback = session.evaluation.category + ". " + session.evaluation.hint;
    rememberDiagnostic(session, null);
    session.attemptEvidence = "";
    clearLocalFeedback(session);
    if (kind === "csharp") {
      const hint = document.getElementById("csharpHint");
      if (hint) { hint.hidden = true; hint.textContent = ""; }
    }
  },
  showBenefit,
  clearBenefit,
  requestHint: requestExplicitHint,
  report(kind, context, result) {
    agents.setProfile(window.LearnerProfiles?.active().id);
    const plan = agents.assess(context, result);
    if (typeof result.passed === "boolean") record("attempt", context, { passed: result.passed, errorType: plan.evaluation?.errorType });
    if (result.passed === true) celebrateCorrect(context, "attempt");
    if (!result.passed) clearBenefit(kind);
    if (sessions.get(kind)?.key === JSON.stringify([context.track, context.lessonId, context.stepId])) {
      const session = currentStep(kind, context);
      clearLocalFeedback(session);
      rememberDiagnostic(session, result.passed === false ? result.detail : null);
      paint(session, plan, result.passed);
      if (plan.evaluation?.passed === false) {
        requestLocalFeedback(session, plan.evaluation, result.submission, result.line, session.attemptEvidence);
      }
    }
    return plan.evaluation?.hint;
  },
  predict(kind, context, correct) {
    agents.setProfile(window.LearnerProfiles?.active().id);
    const plan = agents.answerPrediction(context, correct);
    if (typeof correct === "boolean") record("prediction", context, { passed: correct });
    if (correct === true) celebrateCorrect(context, "prediction");
    if (sessions.get(kind)?.key === JSON.stringify([context.track, context.lessonId, context.stepId])) {
      paint(currentStep(kind, context), plan);
    }
  }
};

window.addEventListener("learnstep:model-change", (event) => {
  modelRuntime = event.detail;
  for (const { extra, context } of sessions.values()) {
    extra.hidden = !context.publicConcept || !modelRuntime.modelConfigured();
  }
});
window.dispatchEvent(new Event("steplearn:agents-ready"));
