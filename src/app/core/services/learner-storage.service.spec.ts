import { describe, expect, it } from "vitest";
import { LearnerStorageService } from "./learner-storage.service";

function memoryStorage(entries: Record<string, string> = {}) {
  const values = new Map(Object.entries(entries));
  return {
    getItem: (key: string) => values.get(key) ?? null
  };
}

describe("learner storage compatibility reader", () => {
  it("reads legacy default records without writing or renaming them", () => {
    const storage = memoryStorage({
      "khotwa-v1": JSON.stringify({ lessons: 7 }),
      "khotwa-growth-v1": JSON.stringify({ stars: 4 }),
      "learnstep-stars-v1:default": JSON.stringify(["attempt"]),
      "learnstep-weekly-v1:default": JSON.stringify([]),
      "steplearn-csharp-v1:default": JSON.stringify({ version: 1, activeLessonId: "csharp-one", lessons: {} })
    });
    const reader = new LearnerStorageService(storage);

    expect(reader.profiles()).toEqual({ ok: true, value: [{ id: "default", name: "المتعلم الحالي" }] });
    expect(reader.read("state")).toEqual({ ok: true, value: { lessons: 7 } });
    expect(reader.read("growth")).toEqual({ ok: true, value: { stars: 4 } });
    expect(reader.read("stars")).toEqual({ ok: true, value: ["attempt"] });
    expect(reader.read("weekly")).toEqual({ ok: true, value: [] });
    expect(reader.read("csharp")).toEqual({
      ok: true,
      value: { version: 1, activeLessonId: "csharp-one", lessons: {} }
    });
  });

  it("resolves only registered profiles and preserves profile-specific keys", () => {
    const storage = memoryStorage({
      "khotwa-learners-v1": JSON.stringify({
        profiles: [
          { id: "learner-abc-123", name: "  Learner   One " },
          { id: "learner-abc-123", name: "Duplicate ID" },
          { id: "not-valid", name: "Invalid ID" }
        ]
      }),
      "khotwa-active-learner-v1": "learner-abc-123",
      "khotwa-learner:learner-abc-123:state": JSON.stringify({ lessons: 3 })
    });
    const reader = new LearnerStorageService(storage);

    expect(reader.activeProfile()).toEqual({
      ok: true,
      value: {
        profile: { id: "learner-abc-123", name: "Learner One" },
        keys: {
          state: "khotwa-learner:learner-abc-123:state",
          growth: "khotwa-learner:learner-abc-123:growth",
          profile: "khotwa-learner:learner-abc-123:profile",
          stars: "learnstep-stars-v1:learner-abc-123",
          weekly: "learnstep-weekly-v1:learner-abc-123",
          csharp: "steplearn-csharp-v1:learner-abc-123"
        }
      }
    });
    expect(reader.read("state")).toEqual({ ok: true, value: { lessons: 3 } });
    expect(reader.read("state", "learner-unknown")).toEqual({ ok: false, error: "unknown-profile" });
  });

  it("surfaces malformed or inaccessible storage without replacing its contents", () => {
    const invalidJson = new LearnerStorageService(memoryStorage({ "khotwa-v1": "{" }));
    expect(invalidJson.read("state")).toEqual({ ok: false, error: "invalid-json" });

    const invalidRegistry = new LearnerStorageService(memoryStorage({
      "khotwa-learners-v1": JSON.stringify({ profiles: "not-an-array" })
    }));
    expect(invalidRegistry.profiles()).toEqual({ ok: false, error: "invalid-registry" });

    const unavailable = new LearnerStorageService({
      getItem: () => {
        throw new Error("storage blocked");
      }
    });
    expect(unavailable.profiles()).toEqual({ ok: false, error: "storage-unavailable" });
  });
});
