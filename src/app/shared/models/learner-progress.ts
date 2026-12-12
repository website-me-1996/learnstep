import { LearnerProfile, StorageReadError } from "./learner-storage";

export type ProgressDataSource = "stars" | "weekly";

export interface LearnerProgressSnapshot {
  profile: LearnerProfile;
  completedLessons: number;
  examplesRun: number;
  corrections: number;
  focusMinutes: number;
  earnedStars: number | null;
  weeklyAttempts: number | null;
  unavailableSources: readonly ProgressDataSource[];
}

export type LearnerProgressResult =
  | { ok: true; value: LearnerProgressSnapshot }
  | { ok: false; error: StorageReadError | "invalid-progress-state" };
