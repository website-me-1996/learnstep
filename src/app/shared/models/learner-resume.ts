import { CourseTrack } from "./curriculum";
import { StorageReadError } from "./learner-storage";

export type LegacyCourseTrack = Extract<CourseTrack, "html" | "css" | "js" | "database">;
export type SpecialCourseTrack = Extract<CourseTrack, "angular" | "csharp">;

export type LearnerResumeSelection =
  | { kind: "lesson"; track: LegacyCourseTrack; legacyId: string; completed: boolean }
  | { kind: "track"; track: SpecialCourseTrack; lessonId?: string };

export type LearnerResumeError =
  | StorageReadError
  | "invalid-resume-state"
  | "invalid-resume-growth"
  | "course-unavailable"
  | "legacy-lesson-not-found";

export type LearnerResumeResult =
  | { ok: true; value: LearnerResumeSelection | null }
  | { ok: false; error: LearnerResumeError };
