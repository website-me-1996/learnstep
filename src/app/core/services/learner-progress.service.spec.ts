import { describe, expect, it } from "vitest";
import { LearnerProgressService } from "./learner-progress.service";
import { LearnerStorageService } from "./learner-storage.service";

function memoryStorage(entries: Record<string, string> = {}) {
  const values = new Map(Object.entries(entries));
  return {
    getItem: (key: string) => values.get(key) ?? null
  };
}

function reward(kind: string, track: string, lessonId: string, stepId: string): string {
  return JSON.stringify([kind, track, lessonId, stepId]);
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
    const snapshot = new LearnerProgressService(new LearnerStorageService(storage)).snapshot(now);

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
    const snapshot = new LearnerProgressService(new LearnerStorageService(storage)).snapshot();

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
    const snapshot = new LearnerProgressService(new LearnerStorageService(storage)).snapshot(now);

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
    const snapshot = new LearnerProgressService(new LearnerStorageService(storage)).snapshot();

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
        unavailableSources: ["stars", "weekly"]
      }
    });
  });

  it("surfaces malformed saved progress instead of displaying invented metrics", () => {
    const storage = memoryStorage({ "khotwa-v1": JSON.stringify(["not", "an", "object"]) });
    expect(new LearnerProgressService(new LearnerStorageService(storage)).snapshot()).toEqual({
      ok: false,
      error: "invalid-progress-state"
    });
  });
});
