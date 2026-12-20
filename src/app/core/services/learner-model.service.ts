import { Injectable, inject } from "@angular/core";
import { LEARNER_STORAGE, LearnerStorageService } from "./learner-storage.service";
import { cleanWeeklyEvents } from "../../../../weekly-coach.js";
import { learningInsights, DAY } from "../../features/dashboard/learner-insights";
import { readTrials, recommend, preferred, topics, type Topic, type Trial } from "../../features/adaptive/adaptive";
import type { LearnerWeeklyEvent } from "../../shared/models/learner-progress";
import type { CoachingStyle } from "./native-code-diagnostics";

export type StyleMode = "auto" | CoachingStyle;

export interface CoachOutcome {
  track: string;
  skill: string | null;
  style: CoachingStyle;
  recovered: boolean;
  at: number;
}

export interface StyleStats {
  samples: number;
  wins: number;
  rate: number | null;
}

export interface LearnerCoachProfile {
  profileId: string;
  phase: "calibrating" | "personalized";
  calibration: {
    spanDays: number;
    targetDays: number;
    activeDays: number;
    targetActiveDays: number;
    evaluatedTasks: number;
    targetTasks: number;
    readinessPercent: number;
  };
  dominantWeakness: {
    family: "syntax" | "names" | "trace" | "concept";
    steps: number;
    days: number;
  } | null;
  weakSkills: readonly { topic: Topic; label: string; pending: number; missed: number }[];
  provenStyle: CoachingStyle | null;
  activeStyle: CoachingStyle;
  earlyAdapted: boolean;
  styleReason: "manual" | "proven" | "weakness" | "early" | "calibrating";
  styleStats: Record<CoachingStyle, StyleStats>;
}

export const CALIBRATION_TARGET_DAYS = 14;
export const CALIBRATION_TARGET_ACTIVE_DAYS = 5;
export const CALIBRATION_TARGET_TASKS = 12;
export const EARLY_ADAPT_TARGET_TASKS = 4;
const COACH_OUTCOME_WINDOW = 28 * DAY;
const MAX_COACH_OUTCOMES = 120;
const VALID_STYLES: readonly CoachingStyle[] = ["visual", "steps", "example"];

export function coachProfileKey(profileId: string): string {
  return `learnstep-coach-profile-v1:${profileId}`;
}

export function parseCoachOutcomes(raw: string | null, now = Date.now()): CoachOutcome[] {
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item): item is CoachOutcome => {
        if (!item || typeof item !== "object" || Array.isArray(item)) return false;
        const o = item as Record<string, unknown>;
        return (
          typeof o["track"] === "string" &&
          o["track"].length > 0 &&
          o["track"].length <= 32 &&
          (o["skill"] === null || (typeof o["skill"] === "string" && Object.hasOwn(topics, o["skill"]))) &&
          typeof o["style"] === "string" &&
          (VALID_STYLES as readonly string[]).includes(o["style"]) &&
          typeof o["recovered"] === "boolean" &&
          typeof o["at"] === "number" &&
          Number.isSafeInteger(o["at"]) &&
          o["at"] <= now &&
          o["at"] > now - COACH_OUTCOME_WINDOW
        );
      })
      .sort((a, b) => a.at - b.at)
      .slice(-MAX_COACH_OUTCOMES);
  } catch {
    return [];
  }
}

export function evaluateLearnerCoachProfile(input: {
  profileId: string;
  weeklyEvents: readonly LearnerWeeklyEvent[];
  adaptiveTrials: readonly Trial[];
  coachOutcomes: readonly CoachOutcome[];
  styleMode: StyleMode;
  now?: number;
}): LearnerCoachProfile {
  const now = input.now ?? Date.now();
  const insights = learningInsights(input.weeklyEvents, now);
  const recentTrials = input.adaptiveTrials.filter(t => t.at <= now && t.at > now - CALIBRATION_TARGET_DAYS * DAY);
  const recentOutcomes = input.coachOutcomes.filter(o => o.at <= now && o.at > now - CALIBRATION_TARGET_DAYS * DAY);

  // Compute real active days and study span across weekly attempts + adaptive trials + coach outcomes (last 14 days).
  const timestamps: number[] = [];
  for (const e of input.weeklyEvents) {
    if (e.at <= now && e.at > now - CALIBRATION_TARGET_DAYS * DAY && e.kind === "attempt") timestamps.push(e.at);
  }
  for (const t of recentTrials) timestamps.push(t.at);
  for (const o of recentOutcomes) timestamps.push(o.at);

  const distinctDates = new Set(timestamps.map(ts => new Date(ts).toDateString()));
  const activeDays = Math.max(insights.days, distinctDates.size);
  const computedSpan = timestamps.length >= 2
    ? Math.floor((Math.max(...timestamps) - Math.min(...timestamps)) / DAY) + 1
    : timestamps.length === 1 ? 1 : 0;
  const spanDays = Math.min(CALIBRATION_TARGET_DAYS, Math.max(insights.span, computedSpan));
  const evaluatedTasks = insights.tasks + recentTrials.length;

  const calibrated =
    !insights.capped &&
    spanDays >= CALIBRATION_TARGET_DAYS &&
    activeDays >= CALIBRATION_TARGET_ACTIVE_DAYS &&
    evaluatedTasks >= CALIBRATION_TARGET_TASKS;

  const spanRatio = Math.min(1, spanDays / CALIBRATION_TARGET_DAYS);
  const daysRatio = Math.min(1, activeDays / CALIBRATION_TARGET_ACTIVE_DAYS);
  const tasksRatio = Math.min(1, evaluatedTasks / CALIBRATION_TARGET_TASKS);
  const readinessPercent = calibrated
    ? 100
    : Math.min(99, Math.round(((spanRatio * 0.45) + (daysRatio * 0.30) + (tasksRatio * 0.25)) * 100));

  // Aggregate real style effectiveness from adaptive trials (visual/steps) + hint recovery outcomes (visual/steps/example).
  const counts: Record<CoachingStyle, { samples: number; wins: number }> = {
    visual: { samples: 0, wins: 0 },
    steps: { samples: 0, wins: 0 },
    example: { samples: 0, wins: 0 }
  };
  for (const trial of input.adaptiveTrials) {
    if (trial.method === "visual" || trial.method === "steps") {
      counts[trial.method].samples++;
      if (trial.ok) counts[trial.method].wins++;
    }
  }
  for (const outcome of input.coachOutcomes) {
    counts[outcome.style].samples++;
    if (outcome.recovered) counts[outcome.style].wins++;
  }

  const styleStats: Record<CoachingStyle, StyleStats> = {
    visual: {
      samples: counts.visual.samples,
      wins: counts.visual.wins,
      rate: counts.visual.samples > 0 ? Math.round((counts.visual.wins / counts.visual.samples) * 100) : null
    },
    steps: {
      samples: counts.steps.samples,
      wins: counts.steps.wins,
      rate: counts.steps.samples > 0 ? Math.round((counts.steps.wins / counts.steps.samples) * 100) : null
    },
    example: {
      samples: counts.example.samples,
      wins: counts.example.wins,
      rate: counts.example.samples > 0 ? Math.round((counts.example.wins / counts.example.samples) * 100) : null
    }
  };

  // Determine proven style only when real comparative evidence exists across at least 2 styles (>=3 samples each).
  const qualified = VALID_STYLES
    .filter(style => styleStats[style].samples >= 3 && styleStats[style].rate !== null)
    .sort((a, b) => (styleStats[b].rate! - styleStats[a].rate!) || (styleStats[b].samples - styleStats[a].samples));

  let provenStyle: CoachingStyle | null = null;
  if (qualified.length >= 2) {
    const top = qualified[0];
    const runnerUp = qualified[1];
    if (styleStats[top].rate! >= 60 && styleStats[top].rate! - styleStats[runnerUp].rate! >= 15) {
      provenStyle = top;
    }
  } else {
    // Also check per-skill adaptive preferred() winner across recent trials.
    const rankedSkills = recommend(input.weeklyEvents, [...input.adaptiveTrials], now);
    const topSkill = rankedSkills[0]?.topic;
    if (topSkill) {
      const winner = preferred([...input.adaptiveTrials], topSkill, now).winner;
      if (winner) provenStyle = winner;
    }
  }

  const recurring = insights.recurring
    ? {
        family: insights.recurring.family as "syntax" | "names" | "trace" | "concept",
        steps: insights.recurring.steps,
        days: insights.recurring.days
      }
    : null;

  const weaknessStyleMap: Record<"syntax" | "names" | "trace" | "concept", CoachingStyle> = {
    syntax: "example",
    names: "visual",
    trace: "steps",
    concept: "steps"
  };

  const weakSkills = recommend(input.weeklyEvents, [...input.adaptiveTrials], now)
    .filter(row => row.priority > 0 || row.missed > 0 || row.pending > 0)
    .slice(0, 3)
    .map(row => ({
      topic: row.topic,
      label: topics[row.topic],
      pending: row.pending,
      missed: row.missed
    }));

  let activeStyle: CoachingStyle;
  let styleReason: LearnerCoachProfile["styleReason"];
  let earlyAdapted = false;

  if (input.styleMode !== "auto") {
    activeStyle = input.styleMode;
    styleReason = "manual";
  } else if (calibrated && provenStyle) {
    activeStyle = provenStyle;
    styleReason = "proven";
  } else if (calibrated && recurring) {
    activeStyle = weaknessStyleMap[recurring.family];
    styleReason = "weakness";
  } else if (!calibrated && evaluatedTasks >= EARLY_ADAPT_TARGET_TASKS) {
    let earlyStyle: CoachingStyle | null = null;
    if (provenStyle) {
      earlyStyle = provenStyle;
    } else {
      const earlyQualified = VALID_STYLES
        .filter(style => styleStats[style].samples >= 2 && styleStats[style].rate !== null && styleStats[style].rate! >= 60)
        .sort((a, b) => (styleStats[b].rate! - styleStats[a].rate!) || (styleStats[b].samples - styleStats[a].samples));
      if (earlyQualified.length === 1) {
        earlyStyle = earlyQualified[0];
      } else if (earlyQualified.length >= 2 && styleStats[earlyQualified[0]].rate! - styleStats[earlyQualified[1]].rate! >= 10) {
        earlyStyle = earlyQualified[0];
      }
    }
    if (!earlyStyle && recurring) {
      earlyStyle = weaknessStyleMap[recurring.family];
    }
    if (!earlyStyle) {
      const familyCounts: Record<"syntax" | "names" | "trace" | "concept", number> = {
        syntax: 0,
        names: 0,
        trace: 0,
        concept: 0
      };
      for (const e of input.weeklyEvents) {
        if (e.at <= now && e.at > now - CALIBRATION_TARGET_DAYS * DAY && e.kind === "attempt" && !e.passed && e.error) {
          const fam: "syntax" | "names" | "trace" | "concept" =
            e.error === "syntax" ? "syntax"
              : e.error === "name" ? "names"
                : e.error === "concept" ? "concept"
                  : "trace";
          familyCounts[fam]++;
        }
      }
      const rankedFamilies = (["syntax", "names", "trace", "concept"] as const)
        .filter(f => familyCounts[f] >= 2)
        .sort((a, b) => familyCounts[b] - familyCounts[a]);
      if (rankedFamilies.length > 0) {
        earlyStyle = weaknessStyleMap[rankedFamilies[0]];
      }
    }
    if (earlyStyle) {
      activeStyle = earlyStyle;
      styleReason = "early";
      earlyAdapted = true;
    } else {
      const leastTested = [...VALID_STYLES].sort((a, b) => styleStats[a].samples - styleStats[b].samples)[0];
      activeStyle = leastTested;
      styleReason = "calibrating";
    }
  } else {
    // During 14-day calibration, rotate cleanly toward the least-tested style so we collect balanced evidence!
    const leastTested = [...VALID_STYLES].sort((a, b) => styleStats[a].samples - styleStats[b].samples)[0];
    activeStyle = leastTested;
    styleReason = "calibrating";
  }

  return {
    profileId: input.profileId,
    phase: calibrated ? "personalized" : "calibrating",
    calibration: {
      spanDays,
      targetDays: CALIBRATION_TARGET_DAYS,
      activeDays,
      targetActiveDays: CALIBRATION_TARGET_ACTIVE_DAYS,
      evaluatedTasks,
      targetTasks: CALIBRATION_TARGET_TASKS,
      readinessPercent
    },
    dominantWeakness: recurring,
    weakSkills,
    provenStyle,
    activeStyle,
    earlyAdapted,
    styleReason,
    styleStats
  };
}

@Injectable({ providedIn: "root" })
export class LearnerModelService {
  private readonly reader = inject(LearnerStorageService);
  private readonly storage = inject(LEARNER_STORAGE) as Storage | null;

  profile(styleMode: StyleMode, explicitProfileId?: string, now = Date.now()): LearnerCoachProfile {
    const active = this.reader.activeProfile();
    const profileId = explicitProfileId || (active.ok ? active.value.profile.id : "default");

    let weeklyEvents: LearnerWeeklyEvent[] = [];
    let adaptiveTrials: Trial[] = [];
    let coachOutcomes: CoachOutcome[] = [];

    if (this.storage) {
      try {
        const weeklyKey = active.ok && active.value.profile.id === profileId
          ? active.value.keys.weekly
          : `learnstep-weekly-v1:${profileId}`;
        const rawWeekly = this.storage.getItem(weeklyKey);
        if (rawWeekly) {
          weeklyEvents = cleanWeeklyEvents(JSON.parse(rawWeekly), now) as LearnerWeeklyEvent[];
        }
      } catch {}

      try {
        const rawAdaptive = this.storage.getItem(`learnstep-adaptive-v1:${profileId}`);
        if (rawAdaptive) adaptiveTrials = readTrials(rawAdaptive, now);
      } catch {}

      try {
        coachOutcomes = parseCoachOutcomes(this.storage.getItem(coachProfileKey(profileId)), now);
      } catch {}
    }

    return evaluateLearnerCoachProfile({
      profileId,
      weeklyEvents,
      adaptiveTrials,
      coachOutcomes,
      styleMode,
      now
    });
  }

  recordOutcome(profileId: string, track: string, skill: string | null, style: CoachingStyle, recovered: boolean, now = Date.now()): boolean {
    if (!this.storage || !profileId) return false;
    const active = this.reader.activeProfile();
    if (!active.ok || active.value.profile.id !== profileId) return false;
    try {
      const key = coachProfileKey(profileId);
      const existing = parseCoachOutcomes(this.storage.getItem(key), now);
      const safeSkill = skill && Object.hasOwn(topics, skill) ? skill : null;
      const next: CoachOutcome[] = [...existing, { track: track.slice(0, 32), skill: safeSkill, style, recovered, at: now }].slice(-MAX_COACH_OUTCOMES);
      this.storage.setItem(key, JSON.stringify(next));
      if (typeof window !== "undefined") {
        window.dispatchEvent(new Event("steplearn:progress-saved"));
      }
      return true;
    } catch {
      return false;
    }
  }
}
