import { Injectable } from "@angular/core";
import {
  LearnerProgressResult,
  LearnerProgressSnapshot,
  ProgressDataSource
} from "../../shared/models/learner-progress";
import { LearnerStorageService } from "./learner-storage.service";

const TRACKS = new Set(["html", "css", "js", "database", "angular", "csharp"]);
const SEEDED_COUNTERS: Readonly<Record<string, number>> = {
  lessons: 4,
  examples: 12,
  fixes: 3,
  minutes: 18
};
const MAX_STARS = 16_000;
const WEEK = 7 * 24 * 60 * 60 * 1000;

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function counter(state: Record<string, unknown>, key: string): number {
  const value = state[key];
  if (!Number.isSafeInteger(value) || typeof value !== "number" || value < 0) return 0;
  if (state["statsVersion"] !== 2 && value === SEEDED_COUNTERS[key]) return 0;
  return Math.min(value, 1_000_000);
}

function isStarReward(value: unknown): value is string {
  if (typeof value !== "string" || value.length > 480) return false;
  try {
    const parsed: unknown = JSON.parse(value);
    if (!Array.isArray(parsed) || parsed.length !== 4) return false;
    const [kind, track, lessonId, stepId] = parsed;
    return (kind === "attempt" || kind === "prediction") &&
      typeof track === "string" && TRACKS.has(track) &&
      [lessonId, stepId].every(id => typeof id === "string" && id.length > 0 && id.length <= 180);
  } catch {
    return false;
  }
}

function weeklyAttemptCount(value: unknown, now: number): number | null {
  if (!Array.isArray(value)) return null;
  return value.slice(-600).filter(event => {
    if (!isRecord(event) || event["kind"] !== "attempt" || typeof event["passed"] !== "boolean") return false;
    const timestamp = event["at"];
    return typeof timestamp === "number" && Number.isFinite(timestamp) &&
      timestamp > now - WEEK && timestamp <= now &&
      typeof event["track"] === "string" && TRACKS.has(event["track"]) &&
      typeof event["lessonId"] === "string" && event["lessonId"].length > 0 && event["lessonId"].length <= 160 &&
      typeof event["stepId"] === "string" && event["stepId"].length > 0 && event["stepId"].length <= 120;
  }).length;
}

@Injectable({ providedIn: "root" })
export class LearnerProgressService {
  constructor(private readonly learnerStorage: LearnerStorageService) {}

  snapshot(now = Date.now()): LearnerProgressResult {
    const active = this.learnerStorage.activeProfile();
    if (!active.ok) return active;

    const profileId = active.value.profile.id;
    const stateResult = this.learnerStorage.read("state", profileId);
    if (!stateResult.ok) return stateResult;
    const state = stateResult.value === null ? {} : stateResult.value;
    if (!isRecord(state)) return { ok: false, error: "invalid-progress-state" };

    const starsResult = this.learnerStorage.read("stars", profileId);
    const weeklyResult = this.learnerStorage.read("weekly", profileId);
    const unavailableSources: ProgressDataSource[] = [];

    let earnedStars: number | null = 0;
    if (!starsResult.ok || (starsResult.value !== null && !Array.isArray(starsResult.value))) {
      earnedStars = null;
      unavailableSources.push("stars");
    } else if (Array.isArray(starsResult.value)) {
      earnedStars = new Set(starsResult.value.slice(0, MAX_STARS).filter(isStarReward)).size;
    }

    let weeklyAttempts: number | null = 0;
    if (!weeklyResult.ok) {
      weeklyAttempts = null;
      unavailableSources.push("weekly");
    } else if (weeklyResult.value !== null) {
      weeklyAttempts = weeklyAttemptCount(weeklyResult.value, now);
      if (weeklyAttempts === null) unavailableSources.push("weekly");
    }

    const value: LearnerProgressSnapshot = {
      profile: active.value.profile,
      completedLessons: counter(state, "lessons"),
      examplesRun: counter(state, "examples"),
      corrections: counter(state, "fixes"),
      focusMinutes: counter(state, "minutes"),
      earnedStars,
      weeklyAttempts,
      unavailableSources
    };
    return { ok: true, value };
  }
}
