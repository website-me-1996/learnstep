import { Injectable } from "@angular/core";
import { LearnerResumeResult, LegacyCourseTrack, SpecialCourseTrack } from "../../shared/models/learner-resume";
import { LearnerStorageService } from "./learner-storage.service";

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function isLegacyTrack(value: unknown): value is LegacyCourseTrack {
  return value === "html" || value === "css" || value === "js" || value === "database";
}

function isSpecialTrack(value: unknown): value is SpecialCourseTrack {
  return value === "angular" || value === "csharp";
}

function lessonNumber(value: unknown): number | null {
  if (value === undefined) return 0;
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 0 || value > 999) return null;
  return value;
}

function isCompleted(completed: readonly unknown[], track: LegacyCourseTrack, index: number): boolean {
  const legacyId = `${track}:${index}`;
  const olderOneBasedId = new RegExp(`^(?:${track === "database" ? "database|db" : track})-(${index + 1})$`, "i");
  return completed.some(value => value === legacyId || (typeof value === "string" && olderOneBasedId.test(value)));
}

@Injectable({ providedIn: "root" })
export class LearnerResumeService {
  constructor(private readonly learnerStorage: LearnerStorageService) {}

  selection(): LearnerResumeResult {
    const active = this.learnerStorage.activeProfile();
    if (!active.ok) return active;

    const stateResult = this.learnerStorage.read("state", active.value.profile.id);
    if (!stateResult.ok) return stateResult;
    if (stateResult.value === null) return { ok: true, value: null };
    if (!isRecord(stateResult.value)) return { ok: false, error: "invalid-resume-state" };

    const state = stateResult.value;
    if (isSpecialTrack(state["resumeTrack"])) {
      return { ok: true, value: { kind: "track", track: state["resumeTrack"] } };
    }

    const track = state["course"];
    if (track === undefined) return { ok: true, value: null };
    if (!isLegacyTrack(track)) return { ok: false, error: "invalid-resume-state" };

    const indexKey = track === "html" ? "htmlLesson" : `${track}Lesson`;
    const index = lessonNumber(state[indexKey]);
    if (index === null) return { ok: false, error: "invalid-resume-state" };

    const growthResult = this.learnerStorage.read("growth", active.value.profile.id);
    if (!growthResult.ok) return growthResult;
    if (growthResult.value !== null && !isRecord(growthResult.value)) {
      return { ok: false, error: "invalid-resume-growth" };
    }
    const growth = growthResult.value;
    const completed = growth && growth["completed"] !== undefined ? growth["completed"] : [];
    if (!Array.isArray(completed)) return { ok: false, error: "invalid-resume-growth" };

    return {
      ok: true,
      value: {
        kind: "lesson",
        track,
        legacyId: `${track}:${index}`,
        completed: isCompleted(completed, track, index)
      }
    };
  }
}
