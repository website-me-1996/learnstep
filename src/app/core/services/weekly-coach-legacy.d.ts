declare module "*weekly-coach.js" {
  export function createWeeklyJournal(options: {storage: Pick<Storage, "getItem" | "setItem">}): {
    record(id:string, context:object, kind:string, data:object): boolean;
  };
  export interface WeeklyEvent {
    kind: "attempt" | "prediction" | "hint";
    at: number;
    track: string;
    lessonId: string;
    stepId: string;
    lessonIndex: number | null;
    concept: string;
    activity: string;
    passed?: boolean;
    error?: string | null;
    stage?: number;
  }

  export interface WeeklySummary {
    attempts: number;
    tasks: number;
    firstPass: number;
    passedTasks: number;
    recovered: number;
    unresolved: number;
    hints: number;
    predictions: number;
    correctPredictions: number;
    enough: boolean;
    repeatedWeakness: boolean;
    strength: string;
    weakness: string;
    strengthEnglish: string;
    weaknessEnglish: string;
    topErrors: { label: string; labelEnglish?: string; count: number }[];
    focus: {
      track: string;
      lessonId: string;
      lessonIndex: number | null;
      concept: string;
      family: string;
    } | null;
    fingerprint: string;
  }

  export interface WeeklyPlanOption {
    id: string;
    label: string;
    instruction: string;
    minutes: number;
  }

  export function cleanWeeklyEvents(events: unknown, now?: number): WeeklyEvent[];
  export function summarizeWeek(events: readonly WeeklyEvent[], now?: number): WeeklySummary;
  export function weeklyPlanOptions(summary: WeeklySummary): WeeklyPlanOption[];
}
