// Exact behavior migrated from weekly-coach.js into strict TypeScript.
import { canonicalLessonId } from "../domain/reward-identity";
import { teachingTracks, teachingFact } from "./tutor-content";
import { weeklyWorkoutIds } from "./hybrid-tutor-policy";
import type { CourseTrack } from "../../shared/models/curriculum";
import type { ProgressAssessmentEvent } from "../../shared/models/progress-sync";

export interface WeeklyEventBase {
  at: number;
  track: CourseTrack;
  lessonId: string;
  stepId: string;
  lessonIndex: number | null;
  concept: string;
  activity: string;
}

export interface WeeklyAttemptOrPredictionEvent extends WeeklyEventBase {
  kind: "attempt" | "prediction";
  passed: boolean;
  error: string | null;
}

export interface WeeklyHintEvent extends WeeklyEventBase {
  kind: "hint";
  stage: number;
}

export type WeeklyEvent = WeeklyAttemptOrPredictionEvent | WeeklyHintEvent;

export interface WeeklySummary {
  attempts: number;
  tasks: number;
  firstPass: number;
  passedTasks: number;
  recovered: number;
  unresolved: number;
  hints: number;
  predictions: number;
  correctPredictions: number;
  enough: boolean;
  repeatedWeakness: boolean;
  strength: string;
  weakness: string;
  strengthEnglish: string;
  weaknessEnglish: string;
  topErrors: { label: string; labelEnglish?: string; count: number }[];
  focus: {
    track: string;
    lessonId: string;
    lessonIndex: number | null;
    concept: string;
    family: string;
  } | null;
  fingerprint: string;
}

export interface WeeklyPlanOption {
  id: string;
  label: string;
  instruction: string;
  minutes: number;
}

export interface WeeklyJournalContext {
  track: string;
  lessonId: string;
  stepId: string;
  lessonIndex?: number;
  publicConcept?: string;
  concept?: string;
  activity?: string;
}

export interface WeeklyJournalData {
  passed?: boolean;
  errorType?: string;
  stage?: number;
}

export interface WeeklyJournal {
  record(profileId: string, context: WeeklyJournalContext, kind: "attempt" | "prediction" | "hint", data?: WeeklyJournalData): boolean;
  activity(profileId: string): { at: number; attempts: number }[];
  summary(profileId: string): WeeklySummary;
}

export interface WeeklyJournalOptions {
  storage?: Pick<Storage, "getItem" | "setItem"> | null;
  clock?: () => number;
}

const DAY = 86_400_000;
const LIMIT = 600;
const RETENTION = 14 * DAY;
const PREFIX = "learnstep-weekly-v1:";
const TRACK_SET = new Set<string>(teachingTracks);

const validProfile = (id: unknown): string =>
  typeof id === "string" && /^(default|learner-[a-z0-9-]{1,60})$/.test(id) ? id : "default";

const labels: Readonly<Record<CourseTrack, string>> = Object.freeze({
  html: "HTML",
  css: "CSS",
  js: "JavaScript",
  database: "SQL",
  angular: "Angular",
  csharp: "C#"
});

const errors: Readonly<Record<string, string>> = Object.freeze({
  syntax: "صياغة التعليمة",
  delimiter: "الأقواس وعلامات الإغلاق",
  typo: "تهجئة الأسماء",
  name: "تعريف الأسماء",
  scope: "نطاق المتغيرات",
  type: "أنواع القيم",
  concept: "فهم الفكرة",
  input: "قراءة المدخلات",
  runtime: "تتبّع التنفيذ",
  output: "مطابقة الناتج",
  unchanged: "تحديد التغيير المطلوب",
  incomplete: "إكمال الجزء المطلوب",
  empty: "بدء التطبيق",
  limit: "حدود المشغّل",
  unsupported: "دعم المشغّل"
});

const nonSkillErrors = new Set<string>(["empty", "limit", "unsupported"]);
const englishErrorFamily: Readonly<Record<string, string>> = {
  syntax: "statement syntax",
  scope: "names, scope, and types",
  output: "execution and output",
  concept: "understanding the concept"
};

const short = (value: unknown, max: number): string =>
  typeof value === "string" ? value.slice(0, max).trim() : "";

const taskKey = (event: Pick<WeeklyEvent, "track" | "lessonId" | "stepId">): string =>
  JSON.stringify([event.track, event.lessonId, event.stepId]);

const errorFamily = (error: string | null | undefined): string => {
  const value = error ?? "";
  return ["syntax", "delimiter"].includes(value)
    ? "syntax"
    : ["typo", "name", "scope", "type"].includes(value)
      ? "scope"
      : ["output", "unchanged", "incomplete", "runtime", "input"].includes(value)
        ? "output"
        : value;
};

function normalize(raw: unknown): WeeklyEvent | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const track = r["track"];
  const kind = r["kind"];
  if (typeof track !== "string" || !TRACK_SET.has(track)) return null;
  if (kind !== "attempt" && kind !== "prediction" && kind !== "hint") return null;
  const lessonId = short(r["lessonId"], 160);
  const stepId = short(r["stepId"], 120);
  const at = r["at"];
  if (!lessonId || !stepId || typeof at !== "number" || !Number.isFinite(at) || at <= 0) return null;
  if (kind !== "hint" && typeof r["passed"] !== "boolean") return null;

  const base: WeeklyEventBase = {
    at,
    track: track as CourseTrack,
    lessonId: canonicalLessonId(track, lessonId),
    stepId,
    lessonIndex:
      typeof r["lessonIndex"] === "number" && Number.isInteger(r["lessonIndex"]) && r["lessonIndex"] >= 0 && r["lessonIndex"] < 10_000
        ? r["lessonIndex"]
        : null,
    concept: short(r["concept"], 180) || labels[track as CourseTrack],
    activity: short(r["activity"], 30)
  };

  if (kind === "hint") {
    const rawStage = r["stage"];
    return {
      ...base,
      kind: "hint",
      stage: typeof rawStage === "number" && Number.isInteger(rawStage) ? Math.max(1, Math.min(4, rawStage)) : 1
    };
  }

  const passed = r["passed"] as boolean;
  const rawError = r["error"];
  return {
    ...base,
    kind,
    passed,
    error: passed
      ? null
      : kind === "prediction"
        ? "concept"
        : typeof rawError === "string" && Object.hasOwn(errors, rawError)
          ? rawError
          : "output"
  };
}

function browserStorage(): Storage | undefined {
  try {
    return globalThis.localStorage;
  } catch {
    return undefined;
  }
}

export function cleanWeeklyEvents(events: unknown, now = Date.now()): WeeklyEvent[] & ProgressAssessmentEvent[] {
  return (Array.isArray(events) ? events : [])
    .map(normalize)
    .filter((event): event is WeeklyEvent => event !== null && event.at >= now - RETENTION && event.at <= now + 60_000)
    .sort((a, b) => a.at - b.at)
    .slice(-LIMIT);
}

export function createWeeklyJournal({
  storage = browserStorage(),
  clock = Date.now
}: WeeklyJournalOptions = {}): WeeklyJournal {
  const memory = new Map<string, WeeklyEvent[]>();

  function read(profileId: string, now: number): WeeklyEvent[] {
    const key = PREFIX + validProfile(profileId);
    let saved: unknown = memory.get(key);
    if (!saved) {
      try {
        saved = JSON.parse(storage?.getItem(key) || "[]");
      } catch {
        saved = [];
      }
    }
    return (Array.isArray(saved) ? saved : [])
      .map(normalize)
      .filter((event): event is WeeklyEvent => event !== null && event.at >= now - RETENTION && event.at <= now)
      .sort((a, b) => a.at - b.at)
      .slice(-LIMIT);
  }

  function record(
    profileId: string,
    context: WeeklyJournalContext,
    kind: "attempt" | "prediction" | "hint",
    data: WeeklyJournalData = {}
  ): boolean {
    const now = clock();
    // Only curriculum IDs, timestamps, and validator evidence are persisted.
    // Never store the learner's submitted code, local prompts or generated text.
    const event = normalize({
      kind,
      at: now,
      track: context.track,
      lessonId: context.lessonId,
      stepId: context.stepId,
      lessonIndex: context.lessonIndex,
      concept: context.publicConcept || context.concept,
      activity: context.activity,
      passed: data.passed,
      error: data.errorType,
      stage: data.stage
    });
    if (!event) return false;
    const key = PREFIX + validProfile(profileId);
    const previous = read(profileId, now);
    const last = previous.at(-1);
    // A duplicated callback from a single run is not another practice attempt.
    if (
      last &&
      now - last.at < 800 &&
      taskKey(last) === taskKey(event) &&
      last.kind === event.kind &&
      (last.kind === "hint" && event.kind === "hint"
        ? last.stage === event.stage
        : last.kind !== "hint" && event.kind !== "hint"
          ? last.passed === event.passed && last.error === event.error
          : false)
    ) {
      return false;
    }
    const next = [...previous, event].slice(-LIMIT);
    memory.set(key, next);
    try {
      storage?.setItem(key, JSON.stringify(next));
    } catch {
      // Storage quota or privacy errors must not interrupt learning.
    }
    return true;
  }

  return {
    record,
    activity(profileId: string): { at: number; attempts: number }[] {
      const now = clock();
      const dates = Array.from({ length: 7 }, (_, i) => {
        const date = new Date(now);
        date.setHours(0, 0, 0, 0);
        date.setDate(date.getDate() + i - 6);
        return { at: date.getTime(), attempts: 0 };
      });
      for (const event of read(profileId, now)) {
        if (event.kind !== "attempt") continue;
        let day: { at: number; attempts: number } | undefined;
        for (let i = dates.length - 1; i >= 0; i--) {
          if (dates[i].at <= event.at) {
            day = dates[i];
            break;
          }
        }
        if (day) day.attempts++;
      }
      return dates;
    },
    summary(profileId: string): WeeklySummary {
      const now = clock();
      return summarizeWeek(read(profileId, now), now);
    }
  };
}

export function summarizeWeek(events: readonly WeeklyEvent[], now = Date.now()): WeeklySummary {
  const week = events
    .map(normalize)
    .filter((event): event is WeeklyEvent => event !== null && event.at > now - 7 * DAY && event.at <= now)
    .sort((a, b) => a.at - b.at);

  const attempts = week.filter((event): event is WeeklyAttemptOrPredictionEvent => event.kind === "attempt");
  const predictions = week.filter((event): event is WeeklyAttemptOrPredictionEvent => event.kind === "prediction");
  const hints = week.filter((event): event is WeeklyHintEvent => event.kind === "hint");

  const tasks = new Map<string, WeeklyAttemptOrPredictionEvent[]>();
  const errorTasks = new Map<string, Map<string, WeeklyAttemptOrPredictionEvent>>();
  const lessonErrors = new Map<string, Map<string, WeeklyAttemptOrPredictionEvent>>();
  const predictionTasks = new Map<string, WeeklyAttemptOrPredictionEvent>();

  for (const event of attempts) {
    const key = taskKey(event);
    let bucket = tasks.get(key);
    if (!bucket) {
      bucket = [];
      tasks.set(key, bucket);
    }
    bucket.push(event);
    if (event.passed || !event.error || nonSkillErrors.has(event.error)) continue;
    const family = errorFamily(event.error);
    let famMap = errorTasks.get(family);
    if (!famMap) {
      famMap = new Map();
      errorTasks.set(family, famMap);
    }
    famMap.set(key, event);
    const groupKey = JSON.stringify([event.track, event.lessonId, family]);
    let lessonMap = lessonErrors.get(groupKey);
    if (!lessonMap) {
      lessonMap = new Map();
      lessonErrors.set(groupKey, lessonMap);
    }
    lessonMap.set(key, event);
  }

  for (const event of predictions) {
    const key = taskKey(event);
    if (!predictionTasks.has(key)) predictionTasks.set(key, event);
  }

  const groups = [...tasks.values()];
  const firstPass = groups.filter(group => group[0].passed).length;
  const passedTasks = groups.filter(group => group.some(event => event.passed)).length;
  const recovered = groups.filter(group =>
    group.some((event, i) => !event.passed && group.slice(i + 1).some(later => later.passed))
  ).length;
  const unresolved = groups.filter(group => !group.at(-1)!.passed).map(group => group.at(-1)!);

  const rank = (source: Map<string, Map<string, WeeklyAttemptOrPredictionEvent>>) =>
    [...source.entries()]
      .map(([key, matches]) => ({ key, count: matches.size, matches: [...matches.values()] }))
      .sort((a, b) => b.count - a.count || b.matches.at(-1)!.at - a.matches.at(-1)!.at);

  const recurrent = rank(errorTasks)[0];
  const conceptGroup = rank(lessonErrors).find(group => group.count >= 2);
  const enough =
    groups.filter(group => group.some(event => event.passed || !event.error || !nonSkillErrors.has(event.error))).length >= 3;
  const weakGroup = enough ? conceptGroup || (recurrent && recurrent.count >= 2 ? recurrent : null) : null;
  const priority: WeeklyEvent | undefined = weakGroup
    ? weakGroup.matches.find(event => unresolved.some(item => taskKey(item) === taskKey(event))) ||
      weakGroup.matches.at(-1)
    : unresolved.filter(event => !event.error || !nonSkillErrors.has(event.error)).at(-1) ||
      attempts.at(-1) ||
      predictions.at(-1);

  const family =
    weakGroup && priority
      ? errorFamily(priority.error)
      : priority && priority.passed === false
        ? errorFamily(priority.error)
        : "transfer";

  const strength =
    recovered >= 2
      ? `عدّلت محاولتك ووصلت إلى المطلوب في ${recovered.toLocaleString("ar-EG")} خطوات مختلفة.`
      : firstPass >= 2
        ? `أنجزت ${firstPass.toLocaleString("ar-EG")} خطوات من أول محاولة مسجّلة خلال الأسبوع.`
        : "نحتاج إلى محاولات أكثر لتحديد نقطة قوة متكررة.";

  const familyLabel =
    family === "scope" ? "تعريف الأسماء وأنواع القيم" : family === "output" ? "تتبّع الكود والناتج" : errors[family];

  const weakness = weakGroup
    ? `ظهر تحدٍّ متكرر في «${familyLabel}» عبر ${weakGroup.count.toLocaleString("ar-EG")} خطوات مختلفة${
        conceptGroup ? ` في درس «${priority?.concept ?? ""}»` : ""
      }.`
    : !enough
      ? "لسه البيانات غير كافية لتحديد نقطة ضعف ثابتة. أكمل ثلاث خطوات مختلفة على الأقل."
      : "لا توجد مشكلة متكررة عبر خطوات مختلفة بما يكفي لتحديد نقطة ضعف واضحة.";

  const strengthEnglish =
    recovered >= 2
      ? `You corrected your attempt and passed ${recovered} different steps.`
      : firstPass >= 2
        ? `You passed ${firstPass} steps on their first recorded attempt this week.`
        : "More attempts will help identify a consistent strength.";

  const weaknessEnglish = weakGroup
    ? `A recurring difficulty with ${englishErrorFamily[family]} appeared across ${weakGroup.count} steps.`
    : !enough
      ? "Complete at least three different steps to identify a recurring difficulty."
      : "Your attempts show no clear recurring difficulty yet.";

  const topErrors = rank(errorTasks)
    .slice(0, 3)
    .map(group => ({
      label:
        group.key === "scope"
          ? "الأسماء والنطاق والأنواع"
          : group.key === "output"
            ? "التنفيذ والناتج"
            : errors[group.key],
      labelEnglish: englishErrorFamily[group.key],
      count: group.count
    }));

  return {
    attempts: attempts.length,
    tasks: tasks.size,
    firstPass,
    passedTasks,
    recovered,
    unresolved: unresolved.length,
    hints: hints.length,
    predictions: predictionTasks.size,
    correctPredictions: [...predictionTasks.values()].filter(event => event.passed).length,
    enough,
    repeatedWeakness: Boolean(weakGroup),
    strength,
    weakness,
    strengthEnglish,
    weaknessEnglish,
    topErrors,
    focus: priority
      ? {
          track: priority.track,
          lessonId: priority.lessonId,
          lessonIndex: priority.lessonIndex,
          concept: priority.concept,
          family
        }
      : null,
    // This fingerprint includes the actual evidence, and is never sent over a network.
    fingerprint: JSON.stringify(
      week.map(event => [
        event.at,
        taskKey(event),
        event.kind,
        event.kind === "hint" ? undefined : event.passed,
        event.kind === "hint" ? undefined : event.error,
        event.kind === "hint" ? event.stage : undefined
      ])
    )
  };
}

export function weeklyPlanOptions(summary: WeeklySummary): WeeklyPlanOption[] {
  if (!summary.focus) return [];
  const { track, concept, family } = summary.focus;
  const material = teachingFact({ track, publicConcept: concept });
  const workouts: Readonly<Record<string, readonly [string, string][]>> = {
    syntax: [
      ["Inspect one delimiter pair and run a tiny example", "افتح مثال الدرس. افحص زوجًا واحدًا من علامات الفتح والإغلاق، ثم شغّل المثال."],
      ["Compare one failing line with the lesson example", "اختر سطرًا واجهت فيه خطأً. قارن بدايته ونهايته بمثال الدرس، وصحّح فرقًا واحدًا."],
      ["Recall the shape of a tiny statement without copying", "اكتب تعليمة قصيرة من ذاكرتك. قارن الصياغة بالمثال ثم شغّلها مرة واحدة."]
    ],
    scope: [
      ["Follow one variable from declaration to use", "اختر اسمًا واحدًا في المثال، وأشر إلى تعريفه ثم استخدامه. غيّر قيمة البداية وشاهد الأثر."],
      ["Draw three boxes: name, type, value", "ارسم ثلاث خانات: الاسم والنوع والقيمة. املأها لمتغير واحد من الدرس، ثم اختبر توقعك."],
      ["Check one name or type rather than rewriting the program", "راجع تعريف اسم واحد في السطر الذي تعثرت عنده. تأكد من مطابقته لموضع الاستخدام ثم جرّب."]
    ],
    output: [
      ["Predict one visible outcome before running code", "قبل التشغيل اكتب ناتجًا متوقعًا واحدًا. شغّل الكود وقارن أول فرق ظهر فقط."],
      ["Trace a single value through two lines", "اتبع قيمة واحدة من أول سطر يتعامل معها إلى ناتجها. لا تنتقل إلى قيمة أخرى الآن."],
      ["Change one input and watch one effect", "غيّر قيمة واحدة في مثال الدرس. توقّع أثرها، شغّل، ثم قارن النتيجة بالتوقع."]
    ],
    concept: [
      ["Explain the concept using one concrete example", `اقرأ المثال في «${material.label}»، ثم قل بجملة واحدة ماذا تطلب من الكمبيوتر أن يفعل.`],
      ["Predict the example then observe the result", material.next],
      ["Compare two possible results and justify a choice", "تخيّل نتيجتين ممكنتين للمثال. استبعد واحدة بالاعتماد على ما ينفذه الكود، ثم شغّل للتحقق."]
    ]
  };
  const transfer: readonly [string, string][] = [
    ["Transfer a known concept by changing only one value", material.next],
    ["Explain one line before running a small example", `اختر سطرًا من درس «${concept}». اشرح أثره في جملة واحدة، ثم شغّله وتحقق.`],
    ["Make a tiny independent experiment instead of repeating the answer", "في المعمل الحر، غيّر قيمة واحدة من مثال الدرس من اختيارك، وتوقّع النتيجة قبل تشغيله."]
  ];
  const ids = weeklyWorkoutIds(family);
  const chosen = Object.hasOwn(workouts, family) ? workouts[family] : transfer;
  return chosen.map(([label, instruction], index) => ({
    id: ids[index],
    label,
    instruction,
    minutes: 5
  }));
}
