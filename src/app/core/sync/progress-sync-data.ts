// Exact behavior migrated from progress-sync-data.js into strict TypeScript.
import { distinctStars } from "../domain/reward-identity";
import { cleanWeeklyEvents } from "../tutor/weekly-coach";
import type {
  CsharpLessonSyncRecord,
  ProgressAdaptiveTrial,
  ProgressCoachOutcome,
  ProgressLessonFlow,
  ProgressStateKey,
  ProgressSyncPayload
} from "../../shared/models/progress-sync";

export interface ProgressStoreAngularAdapter {
  read(profileId: string): Promise<unknown>;
  write(profileId: string, angular: ProgressSyncPayload["angular"]): Promise<boolean>;
}

export interface ProgressStoreOptions {
  storage: Pick<Storage, "getItem" | "setItem">;
  keys: { state: string; growth: string };
  profileId: string;
  angular?: ProgressStoreAngularAdapter;
}

export interface ProgressStore {
  snapshot(): Promise<ProgressSyncPayload>;
  apply(
    incoming: unknown,
    canApply: () => boolean,
    localApplied?: () => void
  ): Promise<boolean>;
}

const webLesson = /^(html|css|js|database):\d{1,3}$/;
const answerId = /^(bug|quiz):(html|css|js|database):\d{1,3}$/;
const identifier = /^[a-zA-Z0-9][a-zA-Z0-9:_.-]{0,179}$/;
const counters: readonly ProgressStateKey[] = [
  "lessons",
  "examples",
  "fixes",
  "minutes",
  "progress",
  "project",
  "htmlLesson",
  "cssLesson",
  "jsLesson",
  "databaseLesson"
];
const ADAPTIVE_DAY = 86_400_000;

export const ADAPTIVE_TOPICS = new Set<string>([
  "loop", "index", "assign", "join", "filter", "html", "css", "binding",
  "branch", "func", "object", "collection", "algo",
  "aggregate", "order", "schema",
  "structure", "forms", "media",
  "selector", "flexgrid", "box",
  "signal", "component"
]);

const ADAPTIVE_METHODS = new Set<ProgressAdaptiveTrial["method"]>(["visual", "steps", "recall", "solo"]);
const COACH_STYLES = new Set<ProgressCoachOutcome["style"]>(["visual", "steps", "example"]);

function csharpStorageKey(learnerId = "default"): string {
  return "steplearn-csharp-v1:" + (/^(default|learner-[a-z0-9-]{1,60})$/.test(learnerId) ? learnerId : "default");
}

const toObject = (value: unknown): Record<string, unknown> =>
  value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};

const positive = (value: unknown, maximum = 1_000_000): number =>
  typeof value === "number" && Number.isInteger(value) && value > 0 ? Math.min(value, maximum) : 0;

const toArray = (value: unknown): unknown[] => (Array.isArray(value) ? value : []);

const ids = (value: unknown, pattern: RegExp, limit: number): string[] =>
  [...new Set(toArray(value).filter((item): item is string => typeof item === "string" && pattern.test(item)))]
    .sort()
    .slice(0, limit);

function mapRecord<T>(
  value: unknown,
  keyPattern: RegExp,
  clean: (item: unknown, key: string) => T | null | false | 0
): Record<string, T> {
  const obj = toObject(value);
  const result: Record<string, T> = {};
  for (const key of Object.keys(obj).sort()) {
    if (!keyPattern.test(key)) continue;
    const item = clean(obj[key], key);
    if (item !== null && item !== false && item !== 0) {
      result[key] = item;
    }
  }
  return result;
}

function booleanMap(value: unknown, keyPattern: RegExp): Record<string, boolean> {
  return mapRecord(value, keyPattern, item => (item === true ? true : false));
}

function cleanFlow(value: unknown): ProgressLessonFlow | null {
  const item = toObject(value);
  const unlocked = positive(item["unlocked"], 40);
  return unlocked ? { current: Math.min(positive(item["current"], 40), unlocked), unlocked } : null;
}

function legacyLesson(id: unknown): unknown {
  if (typeof id !== "string") return id;
  const match = /^(html|css|js|database|db)-(\d+)/i.exec(id);
  if (!match) return id;
  const track = match[1].toLowerCase();
  return `${track === "db" ? "database" : track}:${Number(match[2]) - 1}`;
}

function cleanCsharp(value: unknown): CsharpLessonSyncRecord | null {
  const saved = toObject(value);
  const revision = positive(saved["revision"]);
  if (!revision) return null;
  const furthest = positive(saved["furthest"], 200);
  const verified = booleanMap(saved["verified"], identifier);
  const completed = saved["completed"] === true;
  if (!furthest && !completed && !Object.keys(verified).length) return null;
  return {
    revision,
    step: Math.min(positive(saved["step"], 200), furthest),
    furthest,
    verified,
    completed
  };
}

function cleanAdaptiveTrials(raw: unknown, now = Date.now()): ProgressAdaptiveTrial[] {
  const valid: ProgressAdaptiveTrial[] = [];
  for (const entry of toArray(raw).slice(-600)) {
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) continue;
    const item = entry as Record<string, unknown>;
    const topic = item["topic"];
    const method = item["method"];
    const ok = item["ok"];
    const at = item["at"];
    const seed = item["seed"];
    if (typeof topic !== "string" || !ADAPTIVE_TOPICS.has(topic)) continue;
    if (typeof method !== "string" || !ADAPTIVE_METHODS.has(method as ProgressAdaptiveTrial["method"])) continue;
    if (typeof ok !== "boolean") continue;
    if (typeof at !== "number" || !Number.isSafeInteger(at) || at > now || at <= now - 28 * ADAPTIVE_DAY) continue;
    if (typeof seed !== "number" || !Number.isSafeInteger(seed) || seed < 0 || seed >= 306) continue;
    valid.push({ topic, method: method as ProgressAdaptiveTrial["method"], ok, at, seed });
  }
  valid.sort(
    (a, b) =>
      a.at - b.at ||
      (a.topic < b.topic ? -1 : a.topic > b.topic ? 1 : 0) ||
      a.seed - b.seed ||
      (a.method < b.method ? -1 : a.method > b.method ? 1 : 0)
  );
  const seen = new Set<string>();
  const deduped: ProgressAdaptiveTrial[] = [];
  for (const trial of valid) {
    const id = trial.topic + ":" + trial.seed;
    if (seen.has(id)) continue;
    seen.add(id);
    deduped.push(trial);
  }
  return deduped.slice(-300);
}

function cleanCoachOutcomes(raw: unknown, now = Date.now()): ProgressCoachOutcome[] {
  const valid: ProgressCoachOutcome[] = [];
  for (const entry of toArray(raw).slice(-240)) {
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) continue;
    const item = entry as Record<string, unknown>;
    const track = item["track"];
    const skill = item["skill"];
    const style = item["style"];
    const recovered = item["recovered"];
    const at = item["at"];
    if (typeof track !== "string" || !track.length || track.length > 32) continue;
    if (skill !== null && (typeof skill !== "string" || !ADAPTIVE_TOPICS.has(skill))) continue;
    if (typeof style !== "string" || !COACH_STYLES.has(style as ProgressCoachOutcome["style"])) continue;
    if (typeof recovered !== "boolean") continue;
    if (typeof at !== "number" || !Number.isSafeInteger(at) || at > now || at <= now - 28 * ADAPTIVE_DAY) continue;
    valid.push({
      track,
      skill: skill === null ? null : skill,
      style: style as ProgressCoachOutcome["style"],
      recovered,
      at
    });
  }
  valid.sort(
    (a, b) =>
      a.at - b.at ||
      (a.track < b.track ? -1 : a.track > b.track ? 1 : 0) ||
      (a.style < b.style ? -1 : a.style > b.style ? 1 : 0)
  );
  const seen = new Set<string>();
  const deduped: ProgressCoachOutcome[] = [];
  for (const item of valid) {
    const id = `${item.at}:${item.track}:${item.skill ?? ""}:${item.style}:${item.recovered}`;
    if (seen.has(id)) continue;
    seen.add(id);
    deduped.push(item);
  }
  return deduped.slice(-120);
}

export function normalizeProgress(raw: unknown = {}, now = Date.now()): ProgressSyncPayload {
  const root = toObject(raw);
  const state = toObject(root["state"]);
  const growth = toObject(root["growth"]);
  const csharp = toObject(root["csharp"]);
  const angular = toObject(root["angular"]);

  const normalizedState: Partial<Record<ProgressStateKey, number>> = {};
  for (const key of counters) {
    const value = positive(state[key], key === "progress" || key === "project" ? 100 : 1_000_000);
    if (value) normalizedState[key] = value;
  }

  return {
    version: 1,
    state: normalizedState,
    growth: {
      completed: ids(toArray(growth["completed"]).map(legacyLesson), webLesson, 450),
      stages: mapRecord(growth["stages"], webLesson, item => positive(item, 6)),
      readingSteps: mapRecord(growth["readingSteps"], webLesson, item => positive(item, 10)),
      lessonFlow: mapRecord(growth["lessonFlow"], webLesson, cleanFlow),
      answers: booleanMap(growth["answers"], answerId),
      unlocks: ids(growth["unlocks"], /^[a-z][a-z0-9-]{0,79}$/, 32)
    },
    stars: distinctStars(root["stars"]).sort().slice(0, 16_000),
    assessments: cleanWeeklyEvents(root["assessments"], now),
    adaptive: cleanAdaptiveTrials(root["adaptive"], now),
    coachOutcomes: cleanCoachOutcomes(root["coachOutcomes"], now),
    csharp: { lessons: mapRecord(csharp["lessons"], identifier, cleanCsharp) },
    angular: {
      completed: ids(angular["completed"], identifier, 500),
      lessonIndex: positive(angular["lessonIndex"], 500)
    }
  };
}

function mergeMap<T>(
  left: Readonly<Record<string, T>>,
  right: Readonly<Record<string, T>>,
  combine: (a: T, b: T) => T
): Record<string, T> {
  const combined: Record<string, T> = { ...left };
  for (const [key, item] of Object.entries(right)) {
    combined[key] = Object.hasOwn(left, key) ? combine(left[key], item) : item;
  }
  return combined;
}

export function mergeProgress(left: unknown, right: unknown, now = Date.now()): ProgressSyncPayload {
  const first = normalizeProgress(left, now);
  const second = normalizeProgress(right, now);
  const a = first.growth;
  const b = second.growth;
  const events = [...new Set([...first.assessments, ...second.assessments].map(event => JSON.stringify(event)))].sort();

  const mergedState: Partial<Record<ProgressStateKey, number>> = { ...first.state };
  for (const key of counters) {
    const lv = first.state[key];
    const rv = second.state[key];
    if (lv !== undefined && rv !== undefined) mergedState[key] = Math.max(lv, rv);
    else if (rv !== undefined) mergedState[key] = rv;
  }

  return normalizeProgress(
    {
      state: mergedState,
      growth: {
        completed: [...a.completed, ...b.completed],
        stages: mergeMap(a.stages, b.stages, Math.max),
        readingSteps: mergeMap(a.readingSteps, b.readingSteps, Math.max),
        lessonFlow: mergeMap(a.lessonFlow, b.lessonFlow, (x, y) => ({
          unlocked: Math.max(x.unlocked, y.unlocked),
          current:
            x.unlocked === y.unlocked
              ? Math.max(x.current, y.current)
              : x.unlocked > y.unlocked
                ? x.current
                : y.current
        })),
        answers: { ...a.answers, ...b.answers },
        unlocks: [...a.unlocks, ...b.unlocks]
      },
      stars: [...first.stars, ...second.stars],
      assessments: events.map(event => JSON.parse(event) as unknown),
      adaptive: [...(first.adaptive ?? []), ...(second.adaptive ?? [])],
      coachOutcomes: [...(first.coachOutcomes ?? []), ...(second.coachOutcomes ?? [])],
      csharp: {
        lessons: mergeMap(first.csharp.lessons, second.csharp.lessons, (x, y) => {
          if (x.revision !== y.revision) return x.revision > y.revision ? x : y;
          return {
            revision: x.revision,
            step: Math.max(x.step, y.step),
            furthest: Math.max(x.furthest, y.furthest),
            verified: { ...x.verified, ...y.verified },
            completed: x.completed || y.completed
          };
        })
      },
      angular: {
        completed: [...first.angular.completed, ...second.angular.completed],
        lessonIndex: Math.max(first.angular.lessonIndex, second.angular.lessonIndex)
      }
    },
    now
  );
}

export const sameProgress = (left: unknown, right: unknown): boolean =>
  JSON.stringify(left) === JSON.stringify(right);

export function createProgressStore({
  storage,
  keys,
  profileId,
  angular
}: ProgressStoreOptions): ProgressStore {
  const starKey = "learnstep-stars-v1:" + profileId;
  const weekKey = "learnstep-weekly-v1:" + profileId;
  const adaptiveKey = "learnstep-adaptive-v1:" + profileId;
  const coachKey = "learnstep-coach-profile-v1:" + profileId;
  const csKey = csharpStorageKey(profileId);

  function read(key: string): unknown {
    try {
      return JSON.parse(storage.getItem(key) || "null");
    } catch {
      return null;
    }
  }

  function write(key: string, data: unknown): void {
    storage.setItem(key, JSON.stringify(data));
  }

  async function snapshot(): Promise<ProgressSyncPayload> {
    const angularState = await angular?.read(profileId);
    const state = { ...toObject(read(keys.state)) };
    if (state["statsVersion"] !== 2) {
      const dummyStats: Record<string, number> = {
        lessons: 4,
        examples: 12,
        fixes: 3,
        minutes: 18,
        progress: 26,
        project: 34
      };
      for (const [key, dummy] of Object.entries(dummyStats)) {
        if (state[key] === dummy) delete state[key];
      }
    }
    return normalizeProgress({
      state,
      growth: read(keys.growth),
      stars: read(starKey),
      assessments: read(weekKey),
      adaptive: read(adaptiveKey),
      coachOutcomes: read(coachKey),
      csharp: read(csKey),
      angular: angularState
    });
  }

  return {
    snapshot,
    async apply(
      incoming: unknown,
      canApply: () => boolean,
      localApplied: () => void = () => {}
    ): Promise<boolean> {
      const current = await snapshot();
      if (!canApply()) return false;
      const progress = mergeProgress(current, incoming);
      const state = toObject(read(keys.state));
      const growth = toObject(read(keys.growth));
      const cs = toObject(read(csKey));
      const lessons: Record<string, Record<string, unknown>> = {};
      for (const [id, value] of Object.entries(toObject(cs["lessons"]))) {
        lessons[id] = { ...toObject(value) };
      }
      for (const [id, record] of Object.entries(progress.csharp.lessons)) {
        lessons[id] = { ...toObject(lessons[id]), ...record };
      }
      const previous = normalizeProgress({ growth, csharp: cs });
      write(keys.state, { ...state, ...progress.state, statsVersion: 2 });
      write(keys.growth, {
        ...growth,
        ...progress.growth,
        answers: { ...toObject(growth["answers"]), ...progress.growth.answers },
        stages: { ...toObject(growth["stages"]), ...progress.growth.stages },
        readingSteps: { ...toObject(growth["readingSteps"]), ...progress.growth.readingSteps },
        lessonFlow: { ...toObject(growth["lessonFlow"]), ...progress.growth.lessonFlow }
      });
      if (!sameProgress(previous.csharp, progress.csharp)) {
        write(csKey, { ...cs, version: 1, lessons });
      }
      write(starKey, progress.stars);
      write(weekKey, progress.assessments);
      if (!sameProgress(current.adaptive, progress.adaptive)) {
        write(adaptiveKey, progress.adaptive);
      }
      if (!sameProgress(current.coachOutcomes, progress.coachOutcomes)) {
        write(coachKey, progress.coachOutcomes);
      }
      localApplied();
      if (angular && (progress.angular.completed.length || progress.angular.lessonIndex)) {
        if (!(await angular.write(profileId, progress.angular))) {
          throw new Error("device_storage");
        }
      }
      return true;
    }
  };
}
