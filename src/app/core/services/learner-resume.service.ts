import { Injectable } from "@angular/core";
import { LearnerResumeResult, LegacyCourseTrack, SpecialCourseTrack } from "../../shared/models/learner-resume";
import { parseLearnerGrowthResume, parseLearnerState } from "../../shared/models/learner-records";
import { LearnerStorageService } from "./learner-storage.service";

function isLegacyTrack(value: unknown): value is LegacyCourseTrack {
  return value === "html" || value === "css" || value === "js" || value === "database";
}

function isSpecialTrack(value: unknown): value is SpecialCourseTrack {
  return value === "angular" || value === "csharp";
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
    const state = parseLearnerState(stateResult.value);
    if (!state) return { ok: false, error: "invalid-resume-state" };

    if (isSpecialTrack(state.resumeTrack)) {
      const raw = stateResult.value;
      const saved = raw && typeof raw === "object" && "resumeSpecial" in raw ? raw.resumeSpecial : null;
      if (saved && typeof saved === "object" && "track" in saved && saved.track === state.resumeTrack &&
          "lessonId" in saved && typeof saved.lessonId === "string" && saved.lessonId) {
        return { ok: true, value: { kind: "track", track: state.resumeTrack, lessonId: saved.lessonId } };
      }
      return { ok: true, value: { kind: "track", track: state.resumeTrack } };
    }

    if (!state.hasCourse) return { ok: true, value: null };
    const track = state.course;
    if (!isLegacyTrack(track)) return { ok: false, error: "invalid-resume-state" };

    const index = state.lessonIndices[track];
    if (index === null) return { ok: false, error: "invalid-resume-state" };

    const growthResult = this.learnerStorage.read("growth", active.value.profile.id);
    if (!growthResult.ok) return growthResult;
    const growth = parseLearnerGrowthResume(growthResult.value);
    if (!growth.ok) return { ok: false, error: "invalid-resume-growth" };
    const completed = growth.value?.completed ?? [];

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
