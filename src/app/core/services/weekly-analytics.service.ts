import { Injectable } from "@angular/core";
import {
  cleanWeeklyEvents,
  summarizeWeek,
  weeklyPlanOptions
} from "../../../../weekly-coach.js";
import {
  LearnerWeeklyEvent,
  WeeklyCoachingSummary,
  WeeklyPlanOption
} from "../../shared/models/learner-progress";

export interface WeeklyAnalyticsSnapshot {
  events: readonly LearnerWeeklyEvent[];
  summary: WeeklyCoachingSummary;
}

@Injectable({ providedIn: "root" })
export class WeeklyAnalyticsService {
  read(value: unknown, now = Date.now()): WeeklyAnalyticsSnapshot | null {
    if (!Array.isArray(value)) return null;

    const events = cleanWeeklyEvents(value, now);
    const summary = summarizeWeek(events, now);
    const plans = weeklyPlanOptions(summary);
    return {
      events,
      summary: {
        attempts: summary.attempts,
        tasks: summary.tasks,
        firstPass: summary.firstPass,
        passedTasks: summary.passedTasks,
        recovered: summary.recovered,
        unresolved: summary.unresolved,
        hints: summary.hints,
        predictions: summary.predictions,
        correctPredictions: summary.correctPredictions,
        enough: summary.enough,
        repeatedWeakness: summary.repeatedWeakness,
        strength: summary.strength,
        weakness: summary.weakness,
        strengthEnglish: summary.strengthEnglish,
        weaknessEnglish: summary.weaknessEnglish,
        topErrors: summary.topErrors.map(error => ({
          label: error.label,
          labelEnglish: error.labelEnglish,
          count: error.count
        })),
        focus: summary.focus ? { ...summary.focus } : null,
        plan: plans.map((option): WeeklyPlanOption => ({
          label: option.label,
          instruction: option.instruction,
          minutes: option.minutes
        }))
      }
    };
  }
}
