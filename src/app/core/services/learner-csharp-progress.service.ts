import { Injectable } from "@angular/core";
import {
  LearnerCsharpLessonReference,
  LearnerCsharpProgressReadModel,
  parseLearnerCsharpProgress
} from "../../shared/models/learner-csharp-progress";
import { StorageReadError } from "../../shared/models/learner-storage";
import { LearnerStorageService } from "./learner-storage.service";

export type LearnerCsharpProgressReadResult =
  | { ok: true; value: LearnerCsharpProgressReadModel | null }
  | { ok: false; error: StorageReadError | "invalid-curriculum" | "invalid-record" | "unsupported-version" };

@Injectable({ providedIn: "root" })
export class LearnerCsharpProgressService {
  constructor(private readonly learnerStorage: LearnerStorageService) {}

  read(
    lessons: readonly LearnerCsharpLessonReference[],
    profileId?: string
  ): LearnerCsharpProgressReadResult {
    const stored = this.learnerStorage.read("csharp", profileId);
    if (!stored.ok) return stored;
    if (stored.value === null) return { ok: true, value: null };
    return parseLearnerCsharpProgress(stored.value, lessons);
  }
}
