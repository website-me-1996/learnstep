import {distinctStars} from "./reward-identity.js";
import { storageKey as csharpKey } from "./csharp-progress.js";
import { cleanWeeklyEvents } from "./weekly-coach.js";

const webLesson = /^(html|css|js|database):\d{1,3}$/;
const answerId = /^(bug|quiz):(html|css|js|database):\d{1,3}$/;
const identifier = /^[a-zA-Z0-9][a-zA-Z0-9:_.-]{0,179}$/;
const counters = ["lessons", "examples", "fixes", "minutes", "progress", "project", "htmlLesson", "cssLesson", "jsLesson", "databaseLesson"];
const tracks = ["html", "css", "js", "database", "angular", "csharp"];
const ADAPTIVE_DAY = 86_400_000;
export const ADAPTIVE_TOPICS = new Set([
  "loop", "index", "assign", "join", "filter", "html", "css", "binding",
  "branch", "func", "object", "collection", "algo",
  "aggregate", "order", "schema",
  "structure", "forms", "media",
  "selector", "flexgrid", "box",
  "signal", "component"
]);
const ADAPTIVE_METHODS = new Set(["visual", "steps", "recall", "solo"]);
const COACH_STYLES = new Set(["visual", "steps", "example"]);
const object = value => value && typeof value === "object" && !Array.isArray(value) ? value : {};
const positive = (value, maximum = 1_000_000) => Number.isInteger(value) && value > 0 ? Math.min(value, maximum) : 0;
const array = value => Array.isArray(value) ? value : [];
const ids = (value, pattern, limit) => [...new Set(array(value).filter(item => typeof item === "string" && pattern.test(item)))].sort().slice(0, limit);

function map(value, keyPattern, clean) {
  return Object.fromEntries(Object.keys(object(value)).sort().filter(key => keyPattern.test(key)).flatMap(key => {
    const item = clean(value[key], key);
    return item ? [[key, item]] : [];
  }));
}

function booleanMap(value, keyPattern) {
  return map(value, keyPattern, item => item === true);
}

function flow(item) {
  const unlocked = positive(item?.unlocked, 40);
  return unlocked && { current: Math.min(positive(item.current, 40), unlocked), unlocked };
}

function legacyLesson(id) {
  if (typeof id !== "string") return id;
  const match = /^(html|css|js|database|db)-(\d+)/i.exec(id);
  if (!match) return id;
  const track = match[1].toLowerCase();
  return `${track === "db" ? "database" : track}:${Number(match[2]) - 1}`;
}

function cleanCsharp(saved) {
  if (!positive(saved?.revision)) return null;
  const furthest = positive(saved.furthest, 200);
  const verified = booleanMap(saved.verified, identifier);
  if (!furthest && !saved.completed && !Object.keys(verified).length) return null;
  return { revision: saved.revision, step: Math.min(positive(saved.step, 200), furthest), furthest, verified, completed: saved.completed === true };
}

function cleanAdaptiveTrials(raw, now = Date.now()) {
  const valid = [];
  for (const item of array(raw).slice(-600)) {
    if (!item || typeof item !== "object" || Array.isArray(item)) continue;
    if (typeof item.topic !== "string" || !ADAPTIVE_TOPICS.has(item.topic)) continue;
    if (typeof item.method !== "string" || !ADAPTIVE_METHODS.has(item.method)) continue;
    if (typeof item.ok !== "boolean") continue;
    if (!Number.isSafeInteger(item.at) || item.at > now || item.at <= now - 28 * ADAPTIVE_DAY) continue;
    if (!Number.isSafeInteger(item.seed) || item.seed < 0 || item.seed >= 306) continue;
    valid.push({ topic: item.topic, method: item.method, ok: item.ok, at: item.at, seed: item.seed });
  }
  valid.sort((a, b) => a.at - b.at || (a.topic < b.topic ? -1 : a.topic > b.topic ? 1 : 0) || a.seed - b.seed || (a.method < b.method ? -1 : a.method > b.method ? 1 : 0));
  const seen = new Set();
  const deduped = [];
  for (const trial of valid) {
    const id = trial.topic + ":" + trial.seed;
    if (seen.has(id)) continue;
    seen.add(id);
    deduped.push(trial);
  }
  return deduped.slice(-300);
}

function cleanCoachOutcomes(raw, now = Date.now()) {
  const valid = [];
  for (const item of array(raw).slice(-240)) {
    if (!item || typeof item !== "object" || Array.isArray(item)) continue;
    if (typeof item.track !== "string" || !item.track.length || item.track.length > 32) continue;
    if (item.skill !== null && (typeof item.skill !== "string" || !ADAPTIVE_TOPICS.has(item.skill))) continue;
    if (typeof item.style !== "string" || !COACH_STYLES.has(item.style)) continue;
    if (typeof item.recovered !== "boolean") continue;
    if (!Number.isSafeInteger(item.at) || item.at > now || item.at <= now - 28 * ADAPTIVE_DAY) continue;
    valid.push({ track: item.track, skill: item.skill, style: item.style, recovered: item.recovered, at: item.at });
  }
  valid.sort((a, b) => a.at - b.at || (a.track < b.track ? -1 : a.track > b.track ? 1 : 0) || (a.style < b.style ? -1 : a.style > b.style ? 1 : 0));
  const seen = new Set();
  const deduped = [];
  for (const item of valid) {
    const id = `${item.at}:${item.track}:${item.skill ?? ""}:${item.style}:${item.recovered}`;
    if (seen.has(id)) continue;
    seen.add(id);
    deduped.push(item);
  }
  return deduped.slice(-120);
}

export function normalizeProgress(raw = {}, now = Date.now()) {
  raw = object(raw);
  const state = object(raw.state);
  const growth = object(raw.growth);
  return {
    version: 1,
    state: Object.fromEntries(counters.flatMap(key => {
      const value = positive(state[key], ["progress", "project"].includes(key) ? 100 : 1_000_000);
      return value ? [[key, value]] : [];
    })),
    growth: {
      completed: ids(array(growth.completed).map(legacyLesson), webLesson, 450),
      stages: map(growth.stages, webLesson, item => positive(item, 6)),
      readingSteps: map(growth.readingSteps, webLesson, item => positive(item, 10)),
      lessonFlow: map(growth.lessonFlow, webLesson, flow),
      answers: booleanMap(growth.answers, answerId),
      unlocks: ids(growth.unlocks, /^[a-z][a-z0-9-]{0,79}$/, 32)
    },
    stars: distinctStars(raw.stars).sort().slice(0, 16_000),
    assessments: cleanWeeklyEvents(raw.assessments, now),
    adaptive: cleanAdaptiveTrials(raw.adaptive, now),
    coachOutcomes: cleanCoachOutcomes(raw.coachOutcomes, now),
    csharp: { lessons: map(raw.csharp?.lessons, identifier, cleanCsharp) },
    angular: {
      completed: ids(raw.angular?.completed, identifier, 500),
      lessonIndex: positive(raw.angular?.lessonIndex, 500)
    }
  };
}

function mergeMap(left, right, combine) {
  const combined = { ...left };
  for (const [key, item] of Object.entries(right)) {
    combined[key] = Object.hasOwn(left, key) ? combine(left[key], item) : item;
  }
  return combined;
}

export function mergeProgress(left, right, now = Date.now()) {
  const first = normalizeProgress(left, now);
  const second = normalizeProgress(right, now);
  const a = first.growth, b = second.growth;
  const events = [...new Set([...first.assessments, ...second.assessments].map(event => JSON.stringify(event)))].sort();
  return normalizeProgress({
    state: mergeMap(first.state, second.state, Math.max),
    growth: {
      completed: [...a.completed, ...b.completed],
      stages: mergeMap(a.stages, b.stages, Math.max),
      readingSteps: mergeMap(a.readingSteps, b.readingSteps, Math.max),
      lessonFlow: mergeMap(a.lessonFlow, b.lessonFlow, (x, y) => ({
        unlocked: Math.max(x.unlocked, y.unlocked),
        current: x.unlocked === y.unlocked ? Math.max(x.current, y.current) : x.unlocked > y.unlocked ? x.current : y.current
      })),
      answers: { ...a.answers, ...b.answers },
      unlocks: [...a.unlocks, ...b.unlocks]
    },
    stars: [...first.stars, ...second.stars],
    assessments: events.map(event => JSON.parse(event)),
    adaptive: [...first.adaptive, ...second.adaptive],
    coachOutcomes: [...first.coachOutcomes, ...second.coachOutcomes],
    csharp: { lessons: mergeMap(first.csharp.lessons, second.csharp.lessons, (x, y) => {
      if (x.revision !== y.revision) return x.revision > y.revision ? x : y;
      return { revision: x.revision, step: Math.max(x.step, y.step), furthest: Math.max(x.furthest, y.furthest),
        verified: { ...x.verified, ...y.verified }, completed: x.completed || y.completed };
    }) },
    angular: { completed: [...first.angular.completed, ...second.angular.completed], lessonIndex: Math.max(first.angular.lessonIndex, second.angular.lessonIndex) }
  }, now);
}

export const sameProgress = (left, right) => JSON.stringify(left) === JSON.stringify(right);

export function createProgressStore({ storage, keys, profileId, angular }) {
  const starKey = "learnstep-stars-v1:" + profileId;
  const weekKey = "learnstep-weekly-v1:" + profileId;
  const adaptiveKey = "learnstep-adaptive-v1:" + profileId;
  const coachKey = "learnstep-coach-profile-v1:" + profileId;
  const csKey = csharpKey(profileId);
  function read(key) {
    try { return JSON.parse(storage.getItem(key) || "null"); } catch { return null; }
  }
  function write(key, data) { storage.setItem(key, JSON.stringify(data)); }
  async function snapshot() {
    const angularState = await angular?.read(profileId);
    const state = object(read(keys.state));
    if (state.statsVersion !== 2) {
      for (const [key, dummy] of Object.entries({ lessons: 4, examples: 12, fixes: 3, minutes: 18, progress: 26, project: 34 })) {
        if (state[key] === dummy) delete state[key];
      }
    }
    return normalizeProgress({ state, growth: read(keys.growth), stars: read(starKey), assessments: read(weekKey),
      adaptive: read(adaptiveKey), coachOutcomes: read(coachKey), csharp: read(csKey), angular: angularState });
  }
  return {
    snapshot,
    async apply(incoming, canApply, localApplied = () => {}) {
      const current = await snapshot();
      if (!canApply()) return false;
      const progress = mergeProgress(current, incoming);
      const state = object(read(keys.state));
      const growth = object(read(keys.growth));
      const cs = object(read(csKey));
      const lessons = { ...object(cs.lessons) };
      for (const [id, record] of Object.entries(progress.csharp.lessons)) lessons[id] = { ...object(lessons[id]), ...record };
      const previous = normalizeProgress({ growth, csharp: cs });
      write(keys.state, { ...state, ...progress.state, statsVersion: 2 });
      write(keys.growth, { ...growth, ...progress.growth, answers: { ...object(growth.answers), ...progress.growth.answers },
        stages: { ...object(growth.stages), ...progress.growth.stages },
        readingSteps: { ...object(growth.readingSteps), ...progress.growth.readingSteps },
        lessonFlow: { ...object(growth.lessonFlow), ...progress.growth.lessonFlow } });
      if (!sameProgress(previous.csharp, progress.csharp)) write(csKey, { ...cs, version: 1, lessons });
      write(starKey, progress.stars);
      write(weekKey, progress.assessments);
      if (!sameProgress(current.adaptive, progress.adaptive)) write(adaptiveKey, progress.adaptive);
      if (!sameProgress(current.coachOutcomes, progress.coachOutcomes)) write(coachKey, progress.coachOutcomes);
      localApplied();
      if (angular && (progress.angular.completed.length || progress.angular.lessonIndex)) {
        if (!await angular.write(profileId, progress.angular)) throw new Error("device_storage");
      }
      return true;
    }
  };
}
