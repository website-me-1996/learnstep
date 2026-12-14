import { describe, expect, it } from "vitest";
import { LearnerProgressService } from "./learner-progress.service";
import { LearnerStorageService } from "./learner-storage.service";
import { WeeklyAnalyticsService } from "./weekly-analytics.service";

function memoryStorage(entries: Record<string, string> = {}) {
  const values = new Map(Object.entries(entries));
  return {
    getItem: (key: string) => values.get(key) ?? null
  };
}

function reward(kind: string, track: string, lessonId: string, stepId: string): string {
  return JSON.stringify([kind, track, lessonId, stepId]);
}

function progressService(storage: ReturnType<typeof memoryStorage> | { getItem(key: string): string | null }): LearnerProgressService {
  return new LearnerProgressService(new LearnerStorageService(storage), new WeeklyAnalyticsService());
}

describe("learner progress read model", () => {
  it("reads actual active-profile counters, unique rewards, and recent attempts without writing", () => {
    const now = 1_800_000_000_000;
    const storage = memoryStorage({
      "khotwa-v1": JSON.stringify({ statsVersion: 2, lessons: 8, examples: 14, fixes: 3, minutes: 25 }),
      "learnstep-stars-v1:default": JSON.stringify([
        reward("attempt", "html", "html-01", "step-1"),
        reward("attempt", "html", "html-01", "step-1"),
        reward("prediction", "angular", "angular-01", "step-2"),
        "invalid"
      ]),
      "learnstep-weekly-v1:default": JSON.stringify([
        { kind: "attempt", at: now - 86_400_000, track: "html", lessonId: "html-01", stepId: "step-1", passed: true },
        { kind: "attempt", at: now - 8 * 86_400_000, track: "css", lessonId: "css-01", stepId: "step-1", passed: false },
        { kind: "prediction", at: now, track: "js", lessonId: "js-01", stepId: "step-1", passed: true }
      ])
    });
    const snapshot = progressService(storage).snapshot(now);

    expect(snapshot).toMatchObject({
      ok: true,
      value: {
        profile: { id: "default", name: "المتعلم الحالي" },
        completedLessons: 8,
        examplesRun: 14,
        corrections: 3,
        focusMinutes: 25,
        earnedStars: 2,
        weeklyAttempts: 1,
        unavailableSources: []
      }
    });
    if (snapshot.ok) {
      const expectedDay = new Date(now - 86_400_000);
      expectedDay.setHours(0, 0, 0, 0);
      expect(snapshot.value.weeklyActivity).toHaveLength(7);
      expect(snapshot.value.weeklyActivity.find(day => day.at === expectedDay.getTime())?.attempts).toBe(1);
    }
    expect(Object.keys(storage)).toEqual(["getItem"]);
  });

  it("ignores legacy seeded counters until the application marks real statistics", () => {
    const storage = memoryStorage({
      "khotwa-v1": JSON.stringify({ lessons: 4, examples: 12, fixes: 3, minutes: 18 })
    });
    const snapshot = progressService(storage).snapshot();

    expect(snapshot.ok).toBe(true);
    if (snapshot.ok) {
      expect(snapshot.value).toMatchObject({
        completedLessons: 0,
        examplesRun: 0,
        corrections: 0,
        focusMinutes: 0
      });
      expect(snapshot.value.weeklyActivity).toHaveLength(7);
      expect(snapshot.value.weeklyActivity.every(day => day.attempts === 0)).toBe(true);
    }
  });

  it("uses each registered learner's own state, rewards, and weekly journal", () => {
    const now = 1_800_000_000_000;
    const storage = memoryStorage({
      "khotwa-learners-v1": JSON.stringify({ profiles: [{ id: "learner-abc-123", name: "Learner One" }] }),
      "khotwa-active-learner-v1": "learner-abc-123",
      "khotwa-learner:learner-abc-123:state": JSON.stringify({ statsVersion: 2, lessons: 4 }),
      "learnstep-stars-v1:learner-abc-123": JSON.stringify([reward("attempt", "css", "css-03", "step-2")]),
      "learnstep-weekly-v1:learner-abc-123": JSON.stringify([
        { kind: "attempt", at: now - 60_000, track: "css", lessonId: "css-03", stepId: "step-2", passed: false }
      ])
    });
    const snapshot = progressService(storage).snapshot(now);

    expect(snapshot).toMatchObject({
      ok: true,
      value: {
        profile: { id: "learner-abc-123", name: "Learner One" },
        completedLessons: 4,
        examplesRun: 0,
        corrections: 0,
        focusMinutes: 0,
        earnedStars: 1,
        weeklyAttempts: 1,
        unavailableSources: []
      }
    });
    if (snapshot.ok) expect(snapshot.value.weeklyActivity.reduce((sum, day) => sum + day.attempts, 0)).toBe(1);
  });

  it("keeps usable counters visible and identifies unavailable auxiliary records", () => {
    const values = new Map(Object.entries({ "khotwa-v1": JSON.stringify({ statsVersion: 2, lessons: 2 }) }));
    const storage = {
      getItem(key: string) {
        if (key.startsWith("learnstep-stars-v1:") || key.startsWith("learnstep-weekly-v1:")) {
          throw new Error("storage blocked");
        }
        return values.get(key) ?? null;
      }
    };
    const snapshot = progressService(storage).snapshot();

    expect(snapshot).toEqual({
      ok: true,
      value: {
        profile: { id: "default", name: "المتعلم الحالي" },
        completedLessons: 2,
        examplesRun: 0,
        corrections: 0,
        focusMinutes: 0,
        earnedStars: null,
        weeklyAttempts: null,
        weeklyActivity: [],
        weeklyCoaching: null,
        unavailableSources: ["stars", "weekly"]
      }
    });
  });

  it("surfaces malformed saved progress instead of displaying invented metrics", () => {
    const storage = memoryStorage({ "khotwa-v1": JSON.stringify(["not", "an", "object"]) });
    expect(progressService(storage).snapshot()).toEqual({
      ok: false,
      error: "invalid-progress-state"
    });
  });

  it("uses the existing weekly coach to derive a plan from recorded attempts", () => {
    const now = 1_800_000_000_000;
    const events = [
      { kind: "attempt", at: now - 60_000, track: "js", lessonId: "js-01", stepId: "one", concept: "المتغيرات", passed: false, error: "syntax" },
      { kind: "attempt", at: now - 50_000, track: "js", lessonId: "js-01", stepId: "one", concept: "المتغيرات", passed: true },
      { kind: "attempt", at: now - 40_000, track: "js", lessonId: "js-01", stepId: "two", concept: "المتغيرات", passed: false, error: "syntax" },
      { kind: "attempt", at: now - 30_000, track: "js", lessonId: "js-01", stepId: "three", concept: "المتغيرات", passed: true }
    ];
    const snapshot = progressService(memoryStorage({
      "learnstep-weekly-v1:default": JSON.stringify(events)
    })).snapshot(now);

    expect(snapshot.ok).toBe(true);
    if (!snapshot.ok) return;
    expect(snapshot.value.weeklyCoaching).toMatchObject({
      attempts: 4,
      tasks: 3,
      firstPass: 1,
      passedTasks: 2,
      recovered: 1,
      enough: true,
      repeatedWeakness: true,
      focus: { track: "js", lessonId: "js-01", family: "syntax" }
    });
    expect(snapshot.value.weeklyCoaching?.plan).toHaveLength(3);
    expect(snapshot.value.weeklyCoaching?.plan[0]).toMatchObject({
      label: "Inspect one delimiter pair and run a tiny example",
      minutes: 5
    });
    expect(snapshot.value.weeklyCoaching?.weaknessEnglish).toContain("statement syntax");
  });

  it("does not fabricate a weekly recommendation without sufficient attempt evidence", () => {
    const snapshot = progressService(memoryStorage()).snapshot(1_800_000_000_000);

    expect(snapshot.ok).toBe(true);
    if (!snapshot.ok) return;
    expect(snapshot.value.weeklyCoaching).toMatchObject({
      tasks: 0,
      enough: false,
      focus: null,
      plan: [],
      weaknessEnglish: "Complete at least three different steps to identify a recurring difficulty."
    });
  });

  it("keeps the calendar-day chart separate from the coach's rolling seven-day window", () => {
    const now = new Date(2026, 0, 15, 0, 15).getTime();
    const eventAt = new Date(2026, 0, 8, 23, 30).getTime();
    const snapshot = progressService(memoryStorage({
      "learnstep-weekly-v1:default": JSON.stringify([
        { kind: "attempt", at: eventAt, track: "html", lessonId: "html-01", stepId: "step-1", passed: true }
      ])
    })).snapshot(now);

    expect(snapshot.ok).toBe(true);
    if (!snapshot.ok) return;
    expect(snapshot.value.weeklyAttempts).toBe(0);
    expect(snapshot.value.weeklyActivity.every(day => day.attempts === 0)).toBe(true);
    expect(snapshot.value.weeklyCoaching?.attempts).toBe(1);
  });
  it("keeps runtime limits and empty submissions out of scored weekly coaching",()=>{
    const now=1_800_000_000_000;
    const events=["empty","limit","unsupported"].map((error,i)=>({kind:"attempt",at:now-i,track:"js",lessonId:"js-01",stepId:"s"+i,passed:false,error}));
    const result=new WeeklyAnalyticsService().read(events,now)!;
    expect(result.events).toHaveLength(3);
    expect(result.summary).toMatchObject({attempts:0,tasks:0,unresolved:0,enough:false,focus:null,plan:[]});
  });
});
