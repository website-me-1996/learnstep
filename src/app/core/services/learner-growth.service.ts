import { Injectable } from "@angular/core";
import {
  LearnerGrowthParseResult,
  LearnerGrowthReadModel,
  parseLearnerGrowth
} from "../../shared/models/learner-growth";
import { LearnerStorageService } from "./learner-storage.service";

export type LearnerGrowthReadResult =
  | { ok: true; value: LearnerGrowthReadModel | null }
  | { ok: false; error: "storage-unavailable" | "invalid-json" | "invalid-registry" | "invalid-record" | "unknown-profile" };

@Injectable({ providedIn: "root" })
export class LearnerGrowthService {
  constructor(private readonly learnerStorage: LearnerStorageService) {}

  read(profileId?: string): LearnerGrowthReadResult {
    const stored = this.learnerStorage.read("growth", profileId);
    if (!stored.ok) return stored;
    if (stored.value === null) return { ok: true, value: null };
    const parsed: LearnerGrowthParseResult = parseLearnerGrowth(stored.value);
    return parsed.ok ? parsed : { ok: false, error: "invalid-record" };
  }
}
