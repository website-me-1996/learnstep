export const sameText = value => [String(value), String(value)];

function question(id, title, [task, answer, distractor], hint, correct) {
  return {
    id, kind: "choice", title, task, hint, correct,
    options: correct ? [distractor, answer] : [answer, distractor]
  };
}

export function shortPractice({ id, topic, level, title, goal, sketch, plan, step, review, ...resources }) {
  const first = id.length % 2;
  return {
    id, topic, level, title, goal, sketch, ...resources,
    steps: [
      question("plan", ["حدّد أول خطوة", "Choose the first step"], plan, step.hint, first),
      { id: "apply", title, task: goal, ...step },
      question("review", ["راجع الناتج", "Review the result"], review, step.detailHint || step.hint, 1 - first)
    ]
  };
}
