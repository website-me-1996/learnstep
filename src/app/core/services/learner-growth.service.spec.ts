import { describe, expect, it } from "vitest";
import { LearnerGrowthService } from "./learner-growth.service";
import { LearnerStorageService } from "./learner-storage.service";

function memoryStorage(entries: Record<string, string>) {
  const values = new Map(Object.entries(entries));
  return {
    getItem: (key: string) => values.get(key) ?? null,
    values
  };
}

describe("learner growth storage adapter", () => {
  it("reads profile-scoped growth without writing or exposing another profile", () => {
    const storage = memoryStorage({
      "khotwa-learners-v1": JSON.stringify({ profiles: [{ id: "learner-growth-a", name: "Learner A" }] }),
      "khotwa-active-learner-v1": "learner-growth-a",
      "khotwa-learner:learner-growth-a:growth": JSON.stringify({
        daily: { day: "2026-03-08", completed: true },
        ideaQueue: [{ text: "idea" }]
      })
    });
    const service = new LearnerGrowthService(new LearnerStorageService(storage));

    expect(service.read("learner-growth-a")).toMatchObject({
      ok: true,
      value: {
        daily: { day: "2026-03-08", completed: true },
        ideaQueue: [{ text: "idea" }]
      }
    });
    expect(service.read("default")).toEqual({ ok: true, value: null });
    expect(service.read("learner-missing")).toEqual({ ok: false, error: "unknown-profile" });
    expect(storage.values.has("khotwa-learner:default:growth")).toBe(false);
  });

  it("reports malformed JSON or records and returns null for a missing growth record", () => {
    const malformed = new LearnerGrowthService(new LearnerStorageService(memoryStorage({
      "khotwa-growth-v1": "{"
    })));
    expect(malformed.read()).toEqual({ ok: false, error: "invalid-json" });

    const invalidRecord = new LearnerGrowthService(new LearnerStorageService(memoryStorage({
      "khotwa-growth-v1": "[]"
    })));
    expect(invalidRecord.read()).toEqual({ ok: false, error: "invalid-record" });

    const missing = new LearnerGrowthService(new LearnerStorageService(memoryStorage({})));
    expect(missing.read()).toEqual({ ok: true, value: null });
  });
});
