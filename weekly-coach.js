import {canonicalLessonId} from "./reward-identity.js";
import { teachingTracks, teachingFact } from "./tutor-content.js";
import {weeklyWorkoutIds} from "./hybrid-tutor-policy.js";

const DAY = 86_400_000;
const LIMIT = 600;
const RETENTION = 14 * DAY;
const PREFIX = "learnstep-weekly-v1:";
const validProfile = id => typeof id === "string" && /^(default|learner-[a-z0-9-]{1,60})$/.test(id) ? id : "default";
const labels = Object.freeze({
  html: "HTML", css: "CSS", js: "JavaScript", database: "SQL", angular: "Angular", csharp: "C#"
});
const errors = Object.freeze({
  syntax: "صياغة التعليمة", delimiter: "الأقواس وعلامات الإغلاق", typo: "تهجئة الأسماء",
  name: "تعريف الأسماء", scope: "نطاق المتغيرات", type: "أنواع القيم", concept: "فهم الفكرة",
  input: "قراءة المدخلات", runtime: "تتبّع التنفيذ", output: "مطابقة الناتج", unchanged: "تحديد التغيير المطلوب",
  incomplete: "إكمال الجزء المطلوب", empty: "بدء التطبيق", limit: "حدود المشغّل", unsupported: "دعم المشغّل"
});
const nonSkillErrors = new Set(["empty", "limit", "unsupported"]);
const englishErrorFamily = {
  syntax: "statement syntax", scope: "names, scope, and types", output: "execution and output", concept: "understanding the concept"
};
const short = (value, max) => typeof value === "string" ? value.slice(0, max).trim() : "";
const taskKey = event => JSON.stringify([event.track, event.lessonId, event.stepId]);
const errorFamily = error => ["syntax", "delimiter"].includes(error) ? "syntax"
  : ["typo", "name", "scope", "type"].includes(error) ? "scope"
    : ["output", "unchanged", "incomplete", "runtime", "input"].includes(error) ? "output" : error;

function normalize(raw) {
  if (!raw || !teachingTracks.includes(raw.track) || !["attempt", "prediction", "hint"].includes(raw.kind)) return null;
  const lessonId = short(raw.lessonId, 160), stepId = short(raw.stepId, 120);
  if (!lessonId || !stepId || !Number.isFinite(raw.at) || raw.at <= 0) return null;
  if (raw.kind !== "hint" && typeof raw.passed !== "boolean") return null;
  return {
    kind: raw.kind, at: raw.at, track: raw.track, lessonId: canonicalLessonId(raw.track,lessonId), stepId,
    lessonIndex: Number.isInteger(raw.lessonIndex) && raw.lessonIndex >= 0 && raw.lessonIndex < 10_000 ? raw.lessonIndex : null,
    concept: short(raw.concept, 180) || labels[raw.track],
    activity: short(raw.activity, 30),
    ...(raw.kind === "hint" ? { stage: Number.isInteger(raw.stage) ? Math.max(1, Math.min(4, raw.stage)) : 1 }
      : { passed: raw.passed, error: raw.passed ? null : raw.kind === "prediction" ? "concept" : Object.hasOwn(errors, raw.error) ? raw.error : "output" })
  };
}

function browserStorage() { try { return globalThis.localStorage; } catch { return undefined; } }

export function cleanWeeklyEvents(events, now = Date.now()) {
  return (Array.isArray(events) ? events : []).map(normalize)
    .filter(event => event && event.at >= now - RETENTION && event.at <= now + 60_000)
    .sort((a, b) => a.at - b.at).slice(-LIMIT);
}

export function createWeeklyJournal({ storage = browserStorage(), clock = Date.now } = {}) {
  const memory = new Map();
  function read(profileId, now) {
    const key = PREFIX + validProfile(profileId);
    let saved = memory.get(key);
    if (!saved) {
      try { saved = JSON.parse(storage?.getItem(key) || "[]"); } catch { saved = []; }
    }
    return (Array.isArray(saved) ? saved : []).map(normalize).filter(event => event && event.at >= now - RETENTION && event.at <= now)
      .sort((a, b) => a.at - b.at).slice(-LIMIT);
  }
  function record(profileId, context, kind, data = {}) {
    const now = clock();
    // Only curriculum IDs, timestamps, and validator evidence are persisted.
    // Never store the learner's submitted code, local prompts or generated text.
    const event = normalize({
      kind, at: now, track: context.track, lessonId: context.lessonId, stepId: context.stepId,
      lessonIndex: context.lessonIndex, concept: context.publicConcept || context.concept, activity: context.activity,
      passed: data.passed, error: data.errorType, stage: data.stage
    });
    if (!event) return false;
    const key = PREFIX + validProfile(profileId);
    const previous = read(profileId, now);
    const last = previous.at(-1);
    // A duplicated callback from a single run is not another practice attempt.
    if (last && now - last.at < 800 && taskKey(last) === taskKey(event) && last.kind === event.kind &&
        last.passed === event.passed && last.error === event.error && last.stage === event.stage) return false;
    const next = [...previous, event].slice(-LIMIT);
    memory.set(key, next);
    try { storage?.setItem(key, JSON.stringify(next)); } catch {}
    return true;
  }
  return {
    record,
    activity(profileId) {
      const now = clock();
      const dates = Array.from({ length: 7 }, (_, i) => {
        const date = new Date(now);
        date.setHours(0, 0, 0, 0);
        date.setDate(date.getDate() + i - 6);
        return { at: date.getTime(), attempts: 0 };
      });
      for (const event of read(profileId, now)) {
        if (event.kind !== "attempt") continue;
        const day = dates.findLast(item => item.at <= event.at);
        if (day) day.attempts++;
      }
      return dates;
    },
    summary(profileId) { const now = clock(); return summarizeWeek(read(profileId, now), now); }
  };
}

export function summarizeWeek(events, now = Date.now()) {
  const week = events.map(normalize).filter(event => event && event.at > now - 7 * DAY && event.at <= now).sort((a, b) => a.at - b.at);
  const attempts = week.filter(event => event.kind === "attempt");
  const predictions = week.filter(event => event.kind === "prediction");
  const hints = week.filter(event => event.kind === "hint");
  const tasks = new Map(), errorTasks = new Map(), lessonErrors = new Map(), predictionTasks = new Map();
  for (const event of attempts) {
    const key = taskKey(event);
    if (!tasks.has(key)) tasks.set(key, []);
    tasks.get(key).push(event);
    if (event.passed || nonSkillErrors.has(event.error)) continue;
    const family = errorFamily(event.error);
    if (!errorTasks.has(family)) errorTasks.set(family, new Map());
    errorTasks.get(family).set(key, event);
    const groupKey = JSON.stringify([event.track, event.lessonId, family]);
    if (!lessonErrors.has(groupKey)) lessonErrors.set(groupKey, new Map());
    lessonErrors.get(groupKey).set(key, event);
  }
  for (const event of predictions) if (!predictionTasks.has(taskKey(event))) predictionTasks.set(taskKey(event), event);
  const groups = [...tasks.values()];
  const firstPass = groups.filter(group => group[0].passed).length;
  const passedTasks = groups.filter(group => group.some(event => event.passed)).length;
  const recovered = groups.filter(group => group.some((event, i) => !event.passed && group.slice(i + 1).some(later => later.passed))).length;
  const unresolved = groups.filter(group => !group.at(-1).passed).map(group => group.at(-1));
  const rank = groups => [...groups.entries()].map(([key, matches]) => ({ key, count: matches.size, matches: [...matches.values()] }))
    .sort((a, b) => b.count - a.count || b.matches.at(-1).at - a.matches.at(-1).at);
  const recurrent = rank(errorTasks)[0];
  const conceptGroup = rank(lessonErrors).find(group => group.count >= 2);
  const enough = groups.filter(group => group.some(event => event.passed || !nonSkillErrors.has(event.error))).length >= 3;
  const weakGroup = enough && (conceptGroup || (recurrent?.count >= 2 ? recurrent : null));
  const priority = weakGroup
    ? weakGroup.matches.find(event => unresolved.some(item => taskKey(item) === taskKey(event))) || weakGroup.matches.at(-1)
    : unresolved.filter(event => !nonSkillErrors.has(event.error)).at(-1) || attempts.at(-1) || predictions.at(-1);
  const family = weakGroup ? errorFamily(priority.error) : priority?.passed === false ? errorFamily(priority.error) : "transfer";
  const strength = recovered >= 2 ? `عدّلت محاولتك ووصلت إلى المطلوب في ${recovered.toLocaleString("ar-EG")} خطوات مختلفة.`
    : firstPass >= 2 ? `أنجزت ${firstPass.toLocaleString("ar-EG")} خطوات من أول محاولة مسجّلة خلال الأسبوع.`
      : "نحتاج إلى محاولات أكثر لتحديد نقطة قوة متكررة.";
  const familyLabel = family === "scope" ? "تعريف الأسماء وأنواع القيم" : family === "output" ? "تتبّع الكود والناتج" : errors[family];
  const weakness = weakGroup ? `ظهر تحدٍّ متكرر في «${familyLabel}» عبر ${weakGroup.count.toLocaleString("ar-EG")} خطوات مختلفة${conceptGroup ? ` في درس «${priority.concept}»` : ""}.`
    : !enough ? "لسه البيانات غير كافية لتحديد نقطة ضعف ثابتة. أكمل ثلاث خطوات مختلفة على الأقل."
      : "لا توجد مشكلة متكررة عبر خطوات مختلفة بما يكفي لتحديد نقطة ضعف واضحة.";
  const strengthEnglish = recovered >= 2 ? `You corrected your attempt and passed ${recovered} different steps.`
    : firstPass >= 2 ? `You passed ${firstPass} steps on their first recorded attempt this week.`
      : "More attempts will help identify a consistent strength.";
  const weaknessEnglish = weakGroup ? `A recurring difficulty with ${englishErrorFamily[family]} appeared across ${weakGroup.count} steps.`
    : !enough ? "Complete at least three different steps to identify a recurring difficulty."
      : "Your attempts show no clear recurring difficulty yet.";
  const topErrors = rank(errorTasks).slice(0, 3).map(group => ({ label: group.key === "scope" ? "الأسماء والنطاق والأنواع" : group.key === "output" ? "التنفيذ والناتج" : errors[group.key], labelEnglish: englishErrorFamily[group.key], count: group.count }));
  return {
    attempts: attempts.length, tasks: tasks.size, firstPass, passedTasks, recovered,
    unresolved: unresolved.length, hints: hints.length,
    predictions: predictionTasks.size, correctPredictions: [...predictionTasks.values()].filter(event => event.passed).length,
    enough, repeatedWeakness: Boolean(weakGroup), strength, weakness, strengthEnglish, weaknessEnglish, topErrors,
    focus: priority ? { track: priority.track, lessonId: priority.lessonId, lessonIndex: priority.lessonIndex, concept: priority.concept, family } : null,
    // This fingerprint includes the actual evidence, and is never sent over a network.
    fingerprint: JSON.stringify(week.map(event => [event.at, taskKey(event), event.kind, event.passed, event.error, event.stage]))
  };
}

export function weeklyPlanOptions(summary) {
  if (!summary.focus) return [];
  const { track, concept, family } = summary.focus;
  const material = teachingFact({ track, publicConcept: concept });
  const workouts = {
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
  const transfer = [
    ["Transfer a known concept by changing only one value", material.next],
    ["Explain one line before running a small example", `اختر سطرًا من درس «${concept}». اشرح أثره في جملة واحدة، ثم شغّله وتحقق.`],
    ["Make a tiny independent experiment instead of repeating the answer", "في المعمل الحر، غيّر قيمة واحدة من مثال الدرس من اختيارك، وتوقّع النتيجة قبل تشغيله."]
  ];
  const ids=weeklyWorkoutIds(family);
  return (Object.hasOwn(workouts,family)?workouts[family]:transfer).map(([label, instruction],index) => ({ id:ids[index], label, instruction, minutes: 5 }));
}
