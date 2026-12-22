// Exact behavior migrated from learning-agents.js into strict TypeScript.
export type AgentLevel = "foundational" | "practicing" | "confident";

export interface AgentContext {
  track: string;
  lessonId: string;
  stepId: string;
  concept: string;
  task?: string;
  activity: string;
  completedLessons?: number;
}

export interface AgentExercise {
  concept: string;
  task: string;
  visual: string;
  approach: string;
}

export interface AgentEvaluation {
  passed: boolean;
  errorType: string | null;
  category: string | null;
  hint: string | null;
  hintStage: number;
}

export interface AgentNextStep {
  action: "apply" | "retry" | "advance";
  label: string;
}

export interface AgentPlan {
  level: AgentLevel;
  levelLabel: string;
  exercise: AgentExercise;
  evaluation: AgentEvaluation | null;
  next: AgentNextStep;
}

export interface AgentAssessmentInput {
  passed: boolean;
  errorType?: string | null;
  line?: number | null;
}

export interface AgentPlacementEffort {
  mastered?: boolean;
  failuresBeforePass?: number;
}

interface StoredEffort {
  key: string;
  passed: boolean;
  mastered: boolean;
  failures: number;
  failuresBeforePass: number;
  errorType: string | null;
  line: number | null;
}

interface StoredAnswer {
  key: string;
  correct: boolean;
}

interface StoredEvidence {
  efforts: StoredEffort[];
  answers: StoredAnswer[];
}

export interface LearningAgentsOptions {
  storage?: Pick<Storage, "getItem" | "setItem"> | null;
  profileId?: string;
}

export interface LearningAgentsSnapshotEntry {
  level: AgentLevel;
  levelLabel: string;
  assessed: number;
  predictions: number;
}

export interface LearningAgentsController {
  plan(context: AgentContext): AgentPlan;
  assess(context: AgentContext, result?: AgentAssessmentInput): AgentPlan;
  answerPrediction(context: AgentContext, correct: boolean): AgentPlan;
  snapshot(): Record<string, LearningAgentsSnapshotEntry>;
  setProfile(profileId: string): void;
}

const STORAGE_PREFIX = "khotwa-learning-agents-v1:";
const MAX_ATTEMPTS = 24;
const MAX_PREDICTIONS = 12;

const LEVEL_LABELS: Readonly<Record<AgentLevel, string>> = {
  foundational: "تطبيق موجّه",
  practicing: "تطبيق مع مراجعة",
  confident: "تطبيق مستقل"
};

const LEVEL_ORDER: readonly AgentLevel[] = ["foundational", "practicing", "confident"];

const TRACK_VISUALS: Readonly<Record<string, string>> = {
  html: "الوسم ← العنصر الذي يظهر في الصفحة",
  css: "العنصر المحدد ← القاعدة ← المظهر",
  js: "القيمة قبل التشغيل ← التعليمة ← الأثر",
  database: "البيانات ← الاستعلام ← الصفوف الناتجة",
  angular: "حالة المكوّن ← القالب ← الواجهة",
  csharp: "القيمة قبل التنفيذ ← التعليمة ← التتبّع"
};

const TRACK_ALIASES: Readonly<Record<string, string>> = {
  javascript: "js",
  sql: "database",
  typescript: "angular",
  "c#": "csharp"
};

const ACTIVITY_APPROACHES: Readonly<Record<string, readonly [string, string, string]>> = {
  apply: [
    "حدّد موضع التغيير على مشهد الفكرة قبل استخدام المحرر.",
    "قارن الأثر الذي شاهدته بما توقّعته.",
    "تحقّق من الأثر في المعاينة أو الناتج."
  ],
  quiz: [
    "اقرأ المشهد وابحث فيه عن الجزء الذي يتحدث عنه السؤال.",
    "اربط اختيارك بأثر واحد تتوقّعه في المثال.",
    "اختبر تفسيرك بسؤال: ما الدليل عليه في المثال؟"
  ],
  observe: [
    "تابع السهم في المشهد ولاحظ ما يصل إلى المعاينة.",
    "قارن بين ما في المثال وما ظهر في المعاينة.",
    "حدّد العلاقة بين جزء من المثال وأثره الظاهر."
  ],
  build: [
    "استعن بالمشهد لتعرف مكان الجزء الذي ستبنيه.",
    "شاهد كيف يتغيّر الناتج عند اكتمال الجزء الجديد.",
    "تحقّق من أثر الجزء الذي بنيته في الناتج."
  ],
  edit: [
    "حدّد موضع التغيير قبل أن تبدأ في الكتابة.",
    "قارن أثر هذا التعديل بالنسخة السابقة.",
    "تحقّق من أثر التعديل واترك بقية المثال كما هي."
  ],
  experiment: [
    "اختر جزءًا واحدًا كي تتمكن من ملاحظة أثر فكرتك بوضوح.",
    "توقّع أثر التجربة قبل التشغيل، ثم قارن النتيجة بتوقّعك.",
    "تحقّق من العلاقة بين اختيارك والأثر الذي رأيته."
  ],
  repair: [
    "تتبّع آخر جزء عمل حتى تصل إلى الموضع الذي يحتاج إلى مراجعة.",
    "اقرأ الجزء المشكوك فيه واتّبع أثره في الناتج.",
    "قارن نتيجة التطبيق قبل الإصلاح وبعده."
  ],
  trace: [
    "تابع قيمة واحدة وهي تتغيّر في لوحة التتبّع.",
    "قارن القيم الظاهرة قبل التعليمة وبعدها.",
    "حدّد التعليمة التي تفسّر ظهور القيمة الأخيرة."
  ]
};

const ACTIVITY_ALIASES: Readonly<Record<string, string>> = {
  predict: "quiz",
  prediction: "quiz",
  idea: "observe",
  model: "observe",
  diagnose: "quiz"
};

const ERROR_HINTS: Readonly<Record<string, { category: string; hints: readonly [string, string, string] }>> = {
  empty: {
    category: "التطبيق لم يبدأ بعد",
    hints: [
      "راجع المطلوب وحدّد الجزء الذي ستعمل عليه في المحرر.",
      "ابدأ بتغيير واحد في الموضع الذي حددته، ثم شغّل التطبيق.",
      "ارجع إلى مشهد الفكرة، ثم اكتب الجزء الأول فقط وشاهد أثره."
    ]
  },
  syntax: {
    category: "صياغة الكود",
    hints: [
      "راجع صياغة التعليمة التي توقّف عندها التنفيذ.",
      "اقرأ التعليمة من بدايتها حتى نهايتها وتحقق من الفواصل والعلامات.",
      "قارن شكل التعليمة بمثال الفكرة، ثم غيّر علامة واحدة وأعد التشغيل."
    ]
  },
  delimiter: {
    category: "علامات الفتح والإغلاق",
    hints: [
      "تحقّق من وجود علامة إغلاق لكل علامة فتحتها.",
      "تتبّع الأقواس أو الوسوم أو علامات التنصيص من الداخل إلى الخارج.",
      "حدّد أول علامة مفتوحة لم تُغلق في موضعها، وعالج هذا الموضع وحده."
    ]
  },
  typo: {
    category: "تهجئة اسم أو كلمة",
    hints: [
      "راجع كتابة الأسماء في الجزء الذي عدّلته.",
      "قارن كتابة الاسم عند تعريفه وعند استخدامه، حرفًا بحرف.",
      "راجع شكل الأحرف والمسافات داخل الاسم، ثم أعد تشغيل نفس التجربة."
    ]
  },
  scope: {
    category: "موضع التعريف أو الاستخدام",
    hints: [
      "تتبّع مكان تعريف الاسم الذي تعتمد عليه التعليمة.",
      "اسأل نفسك أين يبدأ نطاق التعريف وأين ينتهي بالنسبة إلى هذا السطر.",
      "اقرأ الكتلة التي تحتوي على التعريف ثم الكتلة التي تستخدمه. حدّد أي تعليمة تستطيع الوصول إليه."
    ]
  },
  name: {
    category: "تعريف اسم أو استخدامه",
    hints: [
      "تحقّق من أن الاسم المستخدم له تعريف واضح في هذا الموضع.",
      "قارن الاسم بتعريفه وراجع حجم الأحرف والأسماء القريبة منه.",
      "تتبّع استخدامًا واحدًا للاسم إلى تعريفه، وافحص إن كان تعريفه ظاهرًا هنا أو مكررًا."
    ]
  },
  type: {
    category: "نوع القيمة",
    hints: [
      "تحقّق من نوع القيمة التي تصل إلى التعليمة.",
      "قارن نوع هذه القيمة بالنوع الذي تقبله التعليمة في هذا الموضع.",
      "تتبّع قيمة واحدة من تعريفها إلى موضع استخدامها لتعرف أين اختلف النوع."
    ]
  },
  concept: {
    category: "تفسير الفكرة",
    hints: [
      "ارجع إلى المشهد وحدّد الأثر الذي يسأل عنه السؤال.",
      "تتبّع ما يحدث قبل هذا الأثر وبعده، ثم قارن بين الاختيارات.",
      "استبعد اختيارًا واحدًا لا يطابق المشهد، ثم راجع تفسيرك لما بقي."
    ]
  },
  unsupported: {
    category: "تعليمة خارج نطاق المشغّل",
    hints: [
      "حدّد التعليمة التي لم يستطع المشغّل تنفيذها.",
      "قارن شكلها بالصيغ التي يعرضها مثال الدرس.",
      "اعزلها في مثال أصغر، وجرّب صيغة من الدرس تؤدي نفس الغرض."
    ]
  },
  limit: {
    category: "حدود المشغّل التعليمي",
    hints: [
      "راجع حجم الجزء الذي يحاول المشغّل تنفيذه.",
      "تحقّق من طول المدخلات وعدد التكرارات أو الأجزاء المتداخلة.",
      "أعد التجربة على بيانات أصغر تكفي لإظهار نفس الفكرة."
    ]
  },
  input: {
    category: "مدخلات البرنامج",
    hints: [
      "راجع البيانات التي أعطيتها للبرنامج عند تشغيله.",
      "قارن عدد القيم وترتيبها بالمدخلات التي يطلبها البرنامج.",
      "جرّب مدخلًا صغيرًا واحدًا وتتبّع كيف يقرؤه البرنامج."
    ]
  },
  runtime: {
    category: "التنفيذ توقف أثناء التشغيل",
    hints: [
      "حدّد آخر جزء عمل قبل توقف التنفيذ.",
      "راقب القيم التي تدخل إلى أول تعليمة بعد الجزء الذي عمل.",
      "تتبّع قيمة واحدة من مصدرها حتى موضع التوقف، ثم أعد التجربة."
    ]
  },
  unchanged: {
    category: "التغيير المطلوب لم يظهر",
    hints: [
      "حدّد في المحرر الجزء الذي يدور حوله المطلوب.",
      "قارن هذا الجزء بالنسخة التي بدأت منها. هل ظهر فيه أي تغيير؟",
      "غيّر قيمة واحدة في الموضع المقصود، ثم افحص أثرها في المعاينة."
    ]
  },
  incomplete: {
    category: "التطبيق يحتاج إلى جزء آخر",
    hints: [
      "اقرأ المطلوب مرة أخرى وحدّد أول جزء لم يظهر أثره.",
      "راجع ما ينتظر هذا الجزء من مدخلات وما يفترض أن ينتج عنه.",
      "ركّز على موضع واحد أكملته جزئيًا. تتبّع أثره قبل تعديل بقية الكود."
    ]
  },
  output: {
    category: "الناتج يحتاج إلى مراجعة",
    hints: [
      "قارن ما ظهر في المعاينة بالنتيجة الموصوفة في المهمة.",
      "اختر أول فرق تلاحظه، وحدّد السطر الذي يمكن أن يغيّره.",
      "تتبّع القيمة أو العنصر في هذا السطر وحده، وجرّب تعديلًا واحدًا ثم شغّل."
    ]
  }
};

const ERROR_ALIASES: Readonly<Record<string, string>> = {
  compile: "syntax",
  "compile-error": "syntax",
  "runtime-error": "runtime",
  exception: "runtime",
  predictive: "incomplete",
  missing: "incomplete",
  required: "incomplete",
  diff: "output",
  mismatch: "output",
  "wrong-output": "output",
  "wrong-answer": "concept",
  comprehension: "concept",
  "type-error": "type",
  "name-error": "name",
  "input-error": "input"
};

function trackName(value: unknown): string {
  const track = typeof value === "string" ? value.toLowerCase() : "";
  return Object.hasOwn(TRACK_ALIASES, track) ? TRACK_ALIASES[track] : track;
}

function errorName(value: unknown): string {
  if (typeof value !== "string") return "output";
  if (Object.hasOwn(ERROR_HINTS, value)) return value;
  return Object.hasOwn(ERROR_ALIASES, value) ? ERROR_ALIASES[value] : "output";
}

function count(value: unknown, limit: number): number {
  return typeof value === "number" && Number.isInteger(value) ? Math.max(0, Math.min(limit, value)) : 0;
}

function lineNumber(value: unknown): number | null {
  return typeof value === "number" && Number.isInteger(value) && value > 0 && value <= 30_001 ? value : null;
}

function arabicNumber(value: number): string {
  return String(value).replace(/[0-9]/g, digit => "٠١٢٣٤٥٦٧٨٩"[Number(digit)]);
}

function shortText(value: unknown, fallback: string): string {
  return typeof value === "string" && value.trim() ? value.trim().slice(0, 540) : fallback;
}

function activityName(value: unknown): string {
  if (typeof value !== "string") return "apply";
  if (Object.hasOwn(ACTIVITY_APPROACHES, value)) return value;
  return Object.hasOwn(ACTIVITY_ALIASES, value) ? ACTIVITY_ALIASES[value] : "apply";
}

function placeLearner({
  efforts = [],
  answers = [],
  completedLessons = 0
}: {
  efforts?: readonly AgentPlacementEffort[];
  answers?: readonly boolean[];
  completedLessons?: number;
} = {}): { level: AgentLevel; levelLabel: string } {
  const recentEfforts = Array.isArray(efforts) ? efforts.slice(-8).filter(effort => typeof effort?.mastered === "boolean") : [];
  const recentAnswers = Array.isArray(answers) ? answers.slice(-5).filter(answer => typeof answer === "boolean") : [];
  const solved = recentEfforts.filter(effort => effort.mastered);
  const firstTries = solved.filter(effort => effort.failuresBeforePass === 0).length;

  // Practical work weighs more than prediction answers. Prior completions keep earlier progress relevant.
  const legacyEvidence = count(completedLessons, 4) * 0.5;
  const evidence = recentEfforts.length * 2 + recentAnswers.length * 0.5 + legacyEvidence;
  const score =
    evidence === 0
      ? 0
      : (firstTries * 2 +
          (solved.length - firstTries) * 1.35 +
          recentAnswers.filter(answer => answer === true).length * 0.5 +
          legacyEvidence * 0.68) /
        evidence;

  let level: AgentLevel = "foundational";
  if (solved.length >= 3 && score >= 0.82) level = "confident";
  else if ((solved.length >= 1 || completedLessons >= 3) && score >= 0.52) level = "practicing";
  return { level, levelLabel: LEVEL_LABELS[level] };
}

function designExercise({
  track,
  level,
  concept,
  task,
  activity,
  evaluation
}: Partial<AgentContext> & { level?: AgentLevel; evaluation?: AgentEvaluation | null } = {}): AgentExercise {
  const kind = trackName(track);
  const activityKind = activityName(activity);
  const levelIndex = Math.max(0, level ? LEVEL_ORDER.indexOf(level) : 0);
  let approach = ACTIVITY_APPROACHES[activityKind][levelIndex];
  if (evaluation?.passed === false) {
    approach =
      activityKind === "quiz"
        ? "أعد قراءة السؤال في ضوء التلميح."
        : "أعد تجربة الفكرة نفسها في ضوء التلميح.";
  }
  return {
    concept: shortText(concept, "أثر تعديل واحد في الكود"),
    task: shortText(task, "نفّذ خطوة التطبيق النشطة وشاهد النتيجة."),
    visual: Object.hasOwn(TRACK_VISUALS, kind) ? TRACK_VISUALS[kind] : "تغيير واحد ← أثر يمكن ملاحظته",
    approach
  };
}

function evaluateApplication({
  passed,
  errorType,
  line,
  previousFailures = 0
}: {
  passed?: boolean;
  errorType?: string | null;
  line?: number | null;
  previousFailures?: number;
} = {}): AgentEvaluation | null {
  if (typeof passed !== "boolean") return null;
  if (passed) return { passed, errorType: null, category: null, hint: null, hintStage: 0 };

  const kind = errorName(errorType);
  const hintStage = count(previousFailures, 2) + 1;
  const location = lineNumber(line);
  const prefix = location && hintStage >= 2 ? `ابدأ من السطر ${arabicNumber(location)}. ` : "";
  const { category, hints } = ERROR_HINTS[kind];
  return { passed, errorType: kind, category, hint: prefix + hints[hintStage - 1], hintStage };
}

function chooseNextStep({ evaluation }: { evaluation?: AgentEvaluation | null } = {}): AgentNextStep {
  if (evaluation?.passed === true) return { action: "advance", label: "انتقل إلى الفكرة التالية" };
  if (evaluation?.passed === false) return { action: "retry", label: "أعد التجربة بالتلميح" };
  return { action: "apply", label: "ابدأ التطبيق" };
}

export const learningAgentCapabilities = Object.freeze({
  placement: placeLearner,
  exercise: designExercise,
  evaluation: evaluateApplication,
  "next-step": chooseNextStep
});

function getBrowserStorage(): Storage | undefined {
  try {
    return globalThis.localStorage;
  } catch {
    return undefined;
  }
}

function safeProfileId(profileId: unknown): string {
  return typeof profileId === "string" && /^(default|learner-[a-z0-9-]{1,60})$/.test(profileId)
    ? profileId
    : "default";
}

function activityKey({ lessonId, stepId }: { lessonId?: unknown; stepId?: unknown }): string {
  const ids = [lessonId, stepId];
  if (
    ids.some(
      id =>
        (typeof id !== "string" && typeof id !== "number") ||
        !String(id).trim() ||
        String(id).length > 120
    )
  ) {
    return "";
  }
  return JSON.stringify(ids.map(String));
}

function normalizeEntryKey(entry: unknown): entry is Record<string, unknown> & { key: string } {
  return entry !== null && typeof entry === "object" && typeof (entry as Record<string, unknown>)["key"] === "string" && String((entry as Record<string, unknown>)["key"]).length <= 500;
}

function normalizeEvidence(data: unknown): StoredEvidence {
  const record = data !== null && typeof data === "object" ? (data as Record<string, unknown>) : null;
  const rawEfforts = Array.isArray(record?.["efforts"]) ? record["efforts"].slice(-MAX_ATTEMPTS).filter(normalizeEntryKey) : [];
  const rawAnswers = Array.isArray(record?.["answers"]) ? record["answers"].slice(-MAX_PREDICTIONS).filter(normalizeEntryKey) : [];
  return {
    efforts: rawEfforts
      .filter(effort => typeof effort["passed"] === "boolean")
      .map(effort => {
        const passed = effort["passed"] as boolean;
        return {
          key: effort.key,
          passed,
          mastered: effort["mastered"] === true,
          failures: passed ? 0 : Math.max(1, count(effort["failures"], 3)),
          failuresBeforePass: count(effort["failuresBeforePass"], 3),
          errorType: passed ? null : errorName(effort["errorType"]),
          line: lineNumber(effort["line"])
        };
      }),
    answers: rawAnswers
      .filter(answer => typeof answer["correct"] === "boolean")
      .map(answer => ({
        key: answer.key,
        correct: answer["correct"] as boolean
      }))
  };
}

function addLatest<T extends { key: string }>(entries: readonly T[], entry: T, maximum: number): T[] {
  return [...entries.filter(item => item.key !== entry.key), entry].slice(-maximum);
}

export function createLearningAgents({
  storage = getBrowserStorage(),
  profileId = "default"
}: LearningAgentsOptions = {}): LearningAgentsController {
  let profile = safeProfileId(profileId);
  const memory = new Map<string, StoredEvidence>();
  const unsaved = new Set<string>();

  function read(track: string): StoredEvidence {
    const storageKey = STORAGE_PREFIX + profile + ":" + track;
    if (!unsaved.has(storageKey)) {
      try {
        const value = storage?.getItem(storageKey);
        if (value !== undefined && value !== null) return normalizeEvidence(JSON.parse(value));
      } catch {
        // A blocked or damaged storage entry starts with this session's evidence.
      }
    }
    return memory.get(storageKey) || normalizeEvidence(null);
  }

  function write(track: string, evidence: StoredEvidence): void {
    const storageKey = STORAGE_PREFIX + profile + ":" + track;
    memory.set(storageKey, evidence);
    try {
      storage?.setItem(storageKey, JSON.stringify(evidence));
      unsaved.delete(storageKey);
    } catch {
      unsaved.add(storageKey);
    }
  }

  function buildPlan(context: AgentContext, evidence: StoredEvidence, key: string): AgentPlan {
    const placement = learningAgentCapabilities.placement({
      efforts: evidence.efforts,
      answers: evidence.answers.map(answer => answer.correct),
      completedLessons: context.completedLessons
    });
    const attempt = evidence.efforts.find(effort => effort.key === key);
    const evaluation = attempt
      ? learningAgentCapabilities.evaluation({
          passed: attempt.passed,
          errorType: attempt.errorType,
          line: attempt.line,
          previousFailures: attempt.failures - 1
        })
      : null;
    return {
      ...placement,
      exercise: learningAgentCapabilities.exercise({ ...context, level: placement.level, evaluation }),
      evaluation,
      next: learningAgentCapabilities["next-step"]({ evaluation })
    };
  }

  function plan(context: AgentContext): AgentPlan {
    const track = trackName(context.track);
    const evidence = Object.hasOwn(TRACK_VISUALS, track) ? read(track) : normalizeEvidence(null);
    return buildPlan(context, evidence, activityKey(context));
  }

  function answerPrediction(context: AgentContext, correct: boolean): AgentPlan {
    const track = trackName(context.track);
    const key = activityKey(context);
    if (!Object.hasOwn(TRACK_VISUALS, track) || !key || typeof correct !== "boolean") return plan(context);

    const evidence = read(track);
    if (!evidence.answers.some(answer => answer.key === key)) {
      evidence.answers = addLatest(evidence.answers, { key, correct }, MAX_PREDICTIONS);
      write(track, evidence);
    }
    return buildPlan(context, evidence, key);
  }

  function assess(context: AgentContext, { passed, errorType, line }: AgentAssessmentInput = { passed: false }): AgentPlan {
    const track = trackName(context.track);
    const key = activityKey(context);
    if (!Object.hasOwn(TRACK_VISUALS, track) || !key || typeof passed !== "boolean") return plan(context);

    const evidence = read(track);
    const previous = evidence.efforts.find(effort => effort.key === key);
    const effort: StoredEffort = {
      key,
      passed,
      mastered: passed || previous?.mastered === true,
      failures: passed ? 0 : count((previous?.failures || 0) + 1, 3),
      failuresBeforePass: previous?.mastered ? previous.failuresBeforePass : previous?.failures || 0,
      errorType: passed ? null : errorName(errorType),
      line: passed ? null : lineNumber(line)
    };
    evidence.efforts = addLatest(evidence.efforts, effort, MAX_ATTEMPTS);
    write(track, evidence);
    return buildPlan(context, evidence, key);
  }

  function snapshot(): Record<string, LearningAgentsSnapshotEntry> {
    return Object.fromEntries(
      Object.keys(TRACK_VISUALS).map(track => {
        const { efforts, answers } = read(track);
        const placement = learningAgentCapabilities.placement({
          efforts,
          answers: answers.map(answer => answer.correct)
        });
        return [track, { ...placement, assessed: efforts.length, predictions: answers.length }];
      })
    );
  }

  return {
    plan,
    answerPrediction,
    assess,
    snapshot,
    setProfile(nextProfileId: string): void {
      profile = safeProfileId(nextProfileId);
    }
  };
}
