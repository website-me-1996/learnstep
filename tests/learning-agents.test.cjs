const { test } = require('node:test');
const assert = require('node:assert/strict');

const learningAgents = import('../learning-agents.js');

function storage() {
  const records = new Map();
  return {
    records,
    getItem: key => records.get(key) ?? null,
    setItem: (key, value) => records.set(key, value)
  };
}

function activity(stepId = 'edit', overrides = {}) {
  return {
    track: 'html', lessonId: 'first-page', stepId,
    concept: 'عنوان الصفحة', task: 'غيّر نص العنوان وشاهد المعاينة.', ...overrides
  };
}

test('placement combines prediction and practical evidence without grading an untried task', async () => {
  const { createLearningAgents } = await learningAgents;
  const agents = createLearningAgents({ storage: storage() });
  const edit = activity();
  const initial = agents.plan(edit);
  assert.equal(initial.level, 'foundational');
  assert.equal(initial.evaluation, null);
  assert.equal(initial.next.action, 'apply');
  assert.equal(initial.exercise.task, edit.task);
  assert.equal(initial.exercise.concept, edit.concept);
  assert.match(initial.exercise.visual, /الصفحة/);

  const incorrect = createLearningAgents({ storage: storage() });
  for (const step of ['question-1', 'question-2', 'question-3', 'question-4']) {
    agents.answerPrediction(activity(step), true);
    incorrect.answerPrediction(activity(step), false);
  }
  assert.equal(agents.plan(edit).level, 'foundational');
  const firstPass = agents.assess(edit, { passed: true });
  const sameResult = incorrect.assess(edit, { passed: true });
  assert.equal(firstPass.level, 'practicing');
  assert.equal(sameResult.level, 'foundational');
  agents.assess(activity('apply'), { passed: true });
  agents.assess(activity('repair'), { passed: true });
  assert.equal(agents.plan(activity('next')).level, 'confident');
  assert.notEqual(agents.plan(activity('next')).exercise.approach, initial.exercise.approach);
  assert.equal(agents.plan(activity('next', { track: 'csharp' })).level, 'foundational');
  assert.equal(agents.plan(activity('next', { track: 'csharp', completedLessons: 3 })).level, 'practicing');
});

test('a failed validation keeps the step active and reveals graduated hints without copying code', async () => {
  const { createLearningAgents } = await learningAgents;
  const saved = storage();
  const agents = createLearningAgents({ storage: saved });
  const edit = activity();
  const attempt = { passed: false, errorType: 'delimiter', line: 7, message: 'NEVER ECHO THE SOLUTION', code: 'SECRET_CODE' };
  const first = agents.assess(edit, attempt);
  const second = agents.assess(edit, attempt);
  const third = agents.assess(edit, attempt);
  const fourth = agents.assess(edit, attempt);
  assert.deepEqual([first, second, third, fourth].map(plan => plan.evaluation.hintStage), [1, 2, 3, 3]);
  assert.equal(new Set([first, second, third].map(plan => plan.evaluation.hint)).size, 3);
  assert.doesNotMatch(first.evaluation.hint, /٧/);
  assert.match(second.evaluation.hint, /السطر ٧/);
  assert.match(first.evaluation.category, /الفتح والإغلاق/);
  assert.equal(third.next.action, 'retry');
  assert.equal(third.exercise.task, edit.task);
  assert.notEqual(third.exercise.approach, agents.plan(activity('other-step')).exercise.approach);
  assert.doesNotMatch(JSON.stringify(third), /NEVER ECHO|SECRET_CODE/);
  assert.doesNotMatch([...saved.records.values()].join(''), /NEVER ECHO|SECRET_CODE/);

  const resumed = createLearningAgents({ storage: saved });
  assert.equal(resumed.plan(edit).evaluation.hintStage, 3);
  const passed = resumed.assess(edit, { passed: true, errorType: 'compile' });
  assert.equal(passed.next.action, 'advance');
  assert.equal(passed.evaluation.hint, null);
  assert.equal(agents.plan(edit).next.action, 'advance');
  assert.equal(resumed.assess(edit, attempt).evaluation.hintStage, 1);
});

test('evidence is scoped to the learner and track, and repeated answers do not inflate placement', async () => {
  const { createLearningAgents } = await learningAgents;
  const saved = storage();
  const agents = createLearningAgents({ storage: saved, profileId: 'learner-one' });
  const edit = activity();
  agents.answerPrediction(edit, false);
  for (let i = 0; i < 10; i++) agents.answerPrediction(edit, true);
  for (let i = 0; i < 4; i++) agents.assess(edit, { passed: true });
  assert.equal(agents.snapshot().html.predictions, 1);
  assert.equal(agents.snapshot().html.assessed, 1);
  assert.notEqual(agents.plan(edit).level, 'confident');

  agents.setProfile('learner-two');
  assert.equal(agents.plan(edit).evaluation, null);
  assert.equal(agents.snapshot().html.predictions, 0);
  agents.assess(activity('edit', { track: 'sql' }), { passed: false, errorType: 'mismatch' });
  assert.equal(agents.plan(activity('edit', { track: 'database' })).evaluation.errorType, 'output');
  assert.equal(agents.plan(edit).evaluation, null);
  agents.setProfile('learner-one');
  assert.equal(agents.plan(edit).evaluation.passed, true);
  assert.equal(agents.snapshot().database.assessed, 0);
});

test('agents preserve session behavior if browser storage is blocked or corrupted', async () => {
  const { createLearningAgents } = await learningAgents;
  const unusableStorage = {
    getItem: () => '{broken JSON',
    setItem: () => { throw new Error('Storage blocked'); }
  };
  const agents = createLearningAgents({ storage: unusableStorage });
  const edit = activity();
  assert.equal(agents.plan(edit).evaluation, null);
  const first = agents.assess(edit, { passed: false, errorType: 'compile', line: -1 });
  const second = agents.assess(edit, { passed: false, errorType: 'compile', line: -1 });
  assert.equal(first.evaluation.errorType, 'syntax');
  assert.equal(second.evaluation.hintStage, 2);
  assert.doesNotMatch(second.evaluation.hint, /السطر/);
  assert.equal(agents.assess(edit, { passed: 'true' }).next.action, 'retry');
  assert.equal(agents.plan(edit).evaluation.hintStage, 2);
});

test('the agents adapt guidance to the same quiz or practical task and classify runtime outcomes', async () => {
  const { createLearningAgents, learningAgentCapabilities } = await learningAgents;
  const agents = createLearningAgents({ storage: storage() });
  const quiz = activity('quiz', { activity: 'quiz', task: 'ما الذي يظهر في المعاينة؟' });
  const initial = agents.plan(quiz);
  assert.match(initial.exercise.approach, /السؤال/);
  assert.doesNotMatch(initial.exercise.approach, /المحرر|التعديل/);
  const retry = agents.assess(quiz, { passed: false, errorType: 'wrong-answer' });
  assert.equal(retry.evaluation.errorType, 'concept');
  assert.match(retry.evaluation.hint, /السؤال/);
  assert.equal(retry.exercise.task, quiz.task);
  assert.match(retry.exercise.approach, /السؤال/);

  const stepTypes = ['observe', 'build', 'edit', 'experiment', 'repair', 'trace'];
  const approaches = stepTypes.map(type => agents.plan(activity(type, { activity: type })).exercise.approach);
  assert.equal(new Set(approaches).size, stepTypes.length);

  const runtimeTypes = ['type', 'name', 'unsupported', 'limit', 'input'];
  const evaluations = runtimeTypes.map(type => learningAgentCapabilities.evaluation({ passed: false, errorType: type }));
  assert.deepEqual(evaluations.map(result => result.errorType), runtimeTypes);
  assert.equal(new Set(evaluations.map(result => result.category)).size, runtimeTypes.length);
});
