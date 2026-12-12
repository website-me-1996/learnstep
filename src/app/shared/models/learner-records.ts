import { LegacyCourseTrack } from "./learner-resume";

const SEEDED_COUNTERS = {
  lessons: 4,
  examples: 12,
  fixes: 3,
  minutes: 18
} as const;

export interface LearnerProgressCounters {
  lessons: number;
  examples: number;
  fixes: number;
  minutes: number;
}

export interface LearnerStateReadModel {
  raw: Readonly<Record<string, unknown>>;
  counters: LearnerProgressCounters;
  course: unknown;
  hasCourse: boolean;
  resumeTrack: unknown;
  lessonIndices: Readonly<Record<LegacyCourseTrack, number | null>>;
}

export interface LearnerGrowthResumeModel {
  raw: Readonly<Record<string, unknown>>;
  completed: readonly unknown[];
}

export interface LearnerProfileCardRecord extends Record<string, unknown> {
  name: string;
  role: string;
  about: string;
  color: "forest" | "ocean" | "plum" | "sunset";
  image: string;
  step: 1 | 2 | 3;
  completed: boolean;
}

export type LearnerGrowthResumeResult =
  | { ok: true; value: LearnerGrowthResumeModel | null }
  | { ok: false };

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function counter(state: Record<string, unknown>, key: keyof typeof SEEDED_COUNTERS): number {
  const value = state[key];
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 0) return 0;
  if (state["statsVersion"] !== 2 && value === SEEDED_COUNTERS[key]) return 0;
  return Math.min(value, 1_000_000);
}

function lessonNumber(value: unknown): number | null {
  if (value === undefined) return 0;
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 0 || value > 999) return null;
  return value;
}

function isProfileColor(value: unknown): value is LearnerProfileCardRecord["color"] {
  return value === "forest" || value === "ocean" || value === "plum" || value === "sunset";
}

function profileStep(value: unknown): 1 | 2 | 3 {
  if (typeof value !== "number" || !Number.isFinite(value)) return 1;
  const step = Math.max(1, Math.min(3, Math.floor(value)));
  if (step <= 1) return 1;
  return step >= 3 ? 3 : 2;
}

export function parseLearnerState(value: unknown): LearnerStateReadModel | null {
  if (!isRecord(value)) return null;
  return {
    raw: value,
    counters: {
      lessons: counter(value, "lessons"),
      examples: counter(value, "examples"),
      fixes: counter(value, "fixes"),
      minutes: counter(value, "minutes")
    },
    course: value["course"],
    hasCourse: value["course"] !== undefined,
    resumeTrack: value["resumeTrack"],
    lessonIndices: {
      html: lessonNumber(value["htmlLesson"]),
      css: lessonNumber(value["cssLesson"]),
      js: lessonNumber(value["jsLesson"]),
      database: lessonNumber(value["databaseLesson"])
    }
  };
}

export function parseLearnerGrowthResume(value: unknown): LearnerGrowthResumeResult {
  if (value === null) return { ok: true, value: null };
  if (!isRecord(value)) return { ok: false };
  const completed = value["completed"] === undefined ? [] : value["completed"];
  if (!Array.isArray(completed)) return { ok: false };
  return { ok: true, value: { raw: value, completed } };
}

export function parseLearnerProfileCard(value: unknown): LearnerProfileCardRecord {
  const stored = isRecord(value) ? value : {};
  const storedColor = stored["color"];
  const storedImage = stored["image"];
  return {
    ...stored,
    name: typeof stored["name"] === "string" ? stored["name"].slice(0, 40) : "",
    role: typeof stored["role"] === "string" ? stored["role"].slice(0, 55) : "",
    about: typeof stored["about"] === "string" ? stored["about"].slice(0, 180) : "",
    color: isProfileColor(storedColor) ? storedColor : "forest",
    image: typeof storedImage === "string" && storedImage.length < 350_000 &&
      /^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(storedImage) ? storedImage : "",
    step: profileStep(stored["step"]),
    completed: stored["completed"] === true
  };
}
