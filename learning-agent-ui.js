import { createLearningAgents } from "./learning-agents.js";
import "./learning-agent-ui.css";

const agents = createLearningAgents({ profileId: window.LearnerProfiles?.active().id });
const sessions = new Map();
const runtimeUrl = "/oaw-runtime.js";
let modelRuntime;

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

function paint(session, plan) {
  if (!session) return;
  const { levelLabel, exercise, evaluation, next } = plan;
  session.level.textContent = levelLabel;
  session.approach.textContent = exercise.approach;
  session.visual.textContent = exercise.visual;
  session.feedback.textContent = evaluation && !evaluation.passed
    ? `${evaluation.category}. ${evaluation.hint}`
    : evaluation?.passed ? next.label : "";
  session.feedback.hidden = !session.feedback.textContent;
  session.followup.hidden = !session.context.retry || !evaluation || evaluation.passed;
  session.followup.textContent = next.label;
}

window.StepLearnAgents = {
  show(kind, context) {
    paint(currentStep(kind, context), agents.plan(context));
  },
  hide(kind) {
    const session = sessions.get(kind);
    if (session) session.host.hidden = true;
  },
  report(kind, context, result) {
    const plan = agents.assess(context, result);
    if (sessions.get(kind)?.key === JSON.stringify([context.track, context.lessonId, context.stepId])) {
      paint(currentStep(kind, context), plan);
    }
    return plan.evaluation?.hint;
  },
  predict(kind, context, correct) {
    const plan = agents.answerPrediction(context, correct);
    if (sessions.get(kind)?.key === JSON.stringify([context.track, context.lessonId, context.stepId])) {
      paint(currentStep(kind, context), plan);
    }
  }
};

window.addEventListener("learnstep:model-change", async () => {
  modelRuntime ||= await import(/* @vite-ignore */ runtimeUrl);
  for (const { extra, context } of sessions.values()) {
    extra.hidden = !context.publicConcept || !modelRuntime.modelConfigured();
  }
});
window.dispatchEvent(new Event("steplearn:agents-ready"));
