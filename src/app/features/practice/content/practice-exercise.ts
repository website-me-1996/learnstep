// @ts-nocheck — Verbatim practice content migrated from root.
export const sameText = value => [String(value), String(value)];

function question(id, title, [task, answer, distractor], hint, correct, detailHint) {
  const item = {
    id, kind: "choice", title, task, hint, correct,
    options: correct ? [distractor, answer] : [answer, distractor]
  };
  if (detailHint) item.detailHint = detailHint;
  return item;
}

const defaultPlanHint = [
  "فكّر في الهدف الأساسي للتمرين قبل كتابة الكود، واستبعد الاختيار البعيد عن المطلوب.",
  "Think about the main goal of the exercise before coding, and eliminate the option that does not fit."
];
const defaultPlanDetail = [
  "اسأل نفسك: أنهي اختيار بيصف الدور الفعلي للخطوة الجاية مباشرة؟",
  "Ask yourself: which option directly describes the role of the next step?"
];
const defaultReviewHint = [
  "راجع النتيجة اللي نفّذتها في الخطوة اللي فاتت وقارنها بالاختيارات.",
  "Review the result from the previous step and compare it with the options."
];
const defaultReviewDetail = [
  "حدّد القيمة أو التغيير الفعلي اللي حصل في النتيجة أو المعاينة واختر اللي يطابقه.",
  "Spot the actual value or visual change produced in the result or preview and pick the matching option."
];

export function shortPractice({ id, topic, level, title, goal, sketch, plan, planHint, planDetailHint, step, review, reviewHint, reviewDetailHint, ...resources }) {
  const first = id.length % 2;
  return {
    id, topic, level, title, goal, sketch, ...resources,
    steps: [
      question("plan", ["حدّد أول خطوة", "Choose the first step"], plan, planHint || defaultPlanHint, first, planDetailHint || defaultPlanDetail),
      { id: "apply", title, task: goal, ...step },
      question("review", ["راجع الناتج", "Review the result"], review, reviewHint || defaultReviewHint, 1 - first, reviewDetailHint || defaultReviewDetail)
    ]
  };
}
