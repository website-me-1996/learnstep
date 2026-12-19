import { CourseTrack } from "./curriculum";

export type ProgressStateKey =
  | "lessons"
  | "examples"
  | "fixes"
  | "minutes"
  | "progress"
  | "project"
  | "htmlLesson"
  | "cssLesson"
  | "jsLesson"
  | "databaseLesson";

export interface ProgressLessonFlow {
  current: number;
  unlocked: number;
}

export interface ProgressSyncGrowth {
  completed: readonly string[];
  stages: Readonly<Record<string, number>>;
  readingSteps: Readonly<Record<string, number>>;
  lessonFlow: Readonly<Record<string, ProgressLessonFlow>>;
  answers: Readonly<Record<string, boolean>>;
  unlocks: readonly string[];
}

interface ProgressAssessmentBase {
  at: number;
  track: CourseTrack;
  lessonId: string;
  stepId: string;
  lessonIndex: number | null;
  concept: string;
  activity: string;
}

export interface ProgressAttemptEvent extends ProgressAssessmentBase {
  kind: "attempt" | "prediction";
  passed: boolean;
  error: string | null;
}

export interface ProgressHintEvent extends ProgressAssessmentBase {
  kind: "hint";
  stage: number;
}

export type ProgressAssessmentEvent = ProgressAttemptEvent | ProgressHintEvent;

export interface CsharpLessonSyncRecord {
  revision: number;
  step: number;
  furthest: number;
  verified: Readonly<Record<string, boolean>>;
  completed: boolean;
}

export interface ProgressAdaptiveTrial {
  topic: string;
  method: "visual" | "steps" | "recall" | "solo";
  ok: boolean;
  at: number;
  seed: number;
}

export interface ProgressCoachOutcome {
  track: string;
  skill: string | null;
  style: "visual" | "steps" | "example";
  recovered: boolean;
  at: number;
}

export interface ProgressSyncPayload {
  version: 1;
  state: Readonly<Partial<Record<ProgressStateKey, number>>>;
  growth: ProgressSyncGrowth;
  stars: readonly string[];
  assessments: readonly ProgressAssessmentEvent[];
  adaptive?: readonly ProgressAdaptiveTrial[];
  coachOutcomes?: readonly ProgressCoachOutcome[];
  csharp: {
    lessons: Readonly<Record<string, CsharpLessonSyncRecord>>;
  };
  angular: {
    completed: readonly string[];
    lessonIndex: number;
  };
}

export interface ProgressSyncResult {
  progress: ProgressSyncPayload;
  savedAt: number | null;
}

export interface ProgressSyncOptions {
  join?: boolean;
}

export interface ProgressSyncSession {
  sync(local: ProgressSyncPayload, options?: ProgressSyncOptions): Promise<ProgressSyncResult>;
}
