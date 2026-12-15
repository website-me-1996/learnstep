import { LearnerProfile, StorageReadError } from "./learner-storage";

export type ProgressDataSource = "stars" | "weekly";

export interface WeeklyActivityDay {
  at: number;
  attempts: number;
}

export interface LearnerWeeklyEvent {
  concept?: string;
  error?: string | null;
  stage?: number;
  kind: "attempt" | "prediction" | "hint";
  at: number;
  track: string;
  lessonId: string;
  stepId: string;
  passed?: boolean;
}

export interface WeeklyPlanOption {
  id?: string;
  label: string;
  instruction: string;
  minutes: number;
}

export interface WeeklyCoachingSummary {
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
  topErrors: readonly { label: string; labelEnglish?: string; count: number }[];
  focus: {
    track: string;
    lessonId: string;
    lessonIndex: number | null;
    concept: string;
    family: string;
  } | null;
  plan: readonly WeeklyPlanOption[];
}

export interface LearnerProgressSnapshot {
  journal?: { events: readonly LearnerWeeklyEvent[]; now: number };
  profile: LearnerProfile;
  completedLessons: number;
  examplesRun: number;
  corrections: number;
  focusMinutes: number;
  earnedStars: number | null;
  weeklyAttempts: number | null;
  weeklyActivity: readonly WeeklyActivityDay[];
  weeklyCoaching: WeeklyCoachingSummary | null;
  unavailableSources: readonly ProgressDataSource[];
}

export type LearnerProgressResult =
  | { ok: true; value: LearnerProgressSnapshot }
  | { ok: false; error: StorageReadError | "invalid-progress-state" };
