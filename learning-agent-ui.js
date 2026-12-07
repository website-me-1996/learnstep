import { createLearningAgents } from "./learning-agents.js";
import "./learning-agent-ui.css";
import { localTutor } from "./local-tutor.js";

const agents = createLearningAgents();
const sessions = new Map();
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
  session.request = undefined;
  session.localStatus = undefined;
  paintFeedback(session);
}

function requestLocalFeedback(session, evaluation, submission, line) {
  if (!localTutor.enabled || localTutor.state === "failed") return;
  const request = {};
  session.request = request;
  session.localStatus = "جارٍ تحليل محاولتك على جهازك…";
  paintFeedback(session);

  const { track, publicConcept, concept } = session.context;
  const kind = evaluation.errorType;
  const candidates = focusOptions[categoryFocus[kind] || kind] || focusOptions.output;
  const source = typeof submission === "string" ? submission : "";
  const lines = source.split("\n");
  const start = Number.isInteger(line) ? Math.max(0, line - 3) : 0;
  const nearby = lines.slice(start, start + 5).join("\n") || source;
  void localTutor.assess({
    track,
    concept: String(publicConcept || concept || "").slice(0, 130),
    diagnostic: kind,
    stage: evaluation.hintStage,
    excerpt: nearby.slice(0, 440),
    options: candidates.map(([description]) => description)
  }).then(choice => {
    if (session.request !== request) return;
    if (choice === null) {
      clearLocalFeedback(session);
      return;
    }
    const location = evaluation.hintStage > 1 && Number.isInteger(line) && line > 0
      ? `راجع السطر ${line.toLocaleString("ar-EG")}. ` : "";
    const hint = candidates[choice][1];
    session.localStatus = `تلميح النموذج المحلي. ${evaluation.category}. ${location}${hint}`;
    paintFeedback(session);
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
    host.replaceChildren(feedback, followup, details);
    session = { key, context, host, level, approach, visual, feedback, followup, extra };
    sessions.set(kind, session);
  }
  session.context = context;
  session.extra.hidden = !context.publicConcept || !modelRuntime?.modelConfigured();
  host.hidden = false;
  return session;
}

function paint(session, plan, verified = session?.context.verified) {
  if (!session) return;
  const { levelLabel, exercise, evaluation, next } = plan;
  session.level.textContent = levelLabel;
  session.approach.textContent = exercise.approach;
  session.visual.textContent = exercise.visual;
  session.baseFeedback = evaluation && !evaluation.passed
    ? `${evaluation.category}. ${evaluation.hint}`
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
    const session = sessions.get(kind);
    if (!session) return;
    if (session.followup.hidden) session.baseFeedback = "";
    clearLocalFeedback(session);
  },
  report(kind, context, result) {
    agents.setProfile(window.LearnerProfiles?.active().id);
    const plan = agents.assess(context, result);
    if (sessions.get(kind)?.key === JSON.stringify([context.track, context.lessonId, context.stepId])) {
      const session = currentStep(kind, context);
      clearLocalFeedback(session);
      paint(session, plan, result.passed);
      if (plan.evaluation?.passed === false) requestLocalFeedback(session, plan.evaluation, result.submission, result.line);
    }
    return plan.evaluation?.hint;
  },
  predict(kind, context, correct) {
    agents.setProfile(window.LearnerProfiles?.active().id);
    const plan = agents.answerPrediction(context, correct);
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
