import { describe, expect, it } from "vitest";
import { LearnerCsharpProgressService } from "./learner-csharp-progress.service";
import { LearnerStorageService } from "./learner-storage.service";

const lessons = [{ id: "csharp-one", revision: 1, steps: [{ id: "start" }] }];

function memoryStorage(entries: Record<string, string>) {
  const values = new Map(Object.entries(entries));
  return {
    getItem: (key: string) => values.get(key) ?? null,
    values
  };
}

describe("learner C# progress storage adapter", () => {
  it("reads the existing per-profile key without writing or exposing another profile", () => {
    const storage = memoryStorage({
      "khotwa-learners-v1": JSON.stringify({ profiles: [{ id: "learner-csharp-a", name: "Learner A" }] }),
      "khotwa-active-learner-v1": "learner-csharp-a",
      "steplearn-csharp-v1:learner-csharp-a": JSON.stringify({
        version: 1,
        activeLessonId: "csharp-one",
        lessons: { "csharp-one": { revision: 1, step: 0, furthest: 0, drafts: { start: "draft" } } }
      })
    });
    const service = new LearnerCsharpProgressService(new LearnerStorageService(storage));

    expect(service.read(lessons, "learner-csharp-a")).toMatchObject({
      ok: true,
      value: {
        progress: {
          activeLessonId: "csharp-one",
          lessons: { "csharp-one": { drafts: { start: "draft" } } }
        }
      }
    });
    expect(service.read(lessons, "default")).toEqual({ ok: true, value: null });
    expect(service.read(lessons, "learner-missing")).toEqual({ ok: false, error: "unknown-profile" });
    expect(storage.values.has("steplearn-csharp-v1:default")).toBe(false);
  });

  it("surfaces malformed stored JSON and unsupported versions", () => {
    const malformed = new LearnerCsharpProgressService(new LearnerStorageService(memoryStorage({
      "steplearn-csharp-v1:default": "{"
    })));
    expect(malformed.read(lessons)).toEqual({ ok: false, error: "invalid-json" });

    const unsupported = new LearnerCsharpProgressService(new LearnerStorageService(memoryStorage({
      "steplearn-csharp-v1:default": JSON.stringify({ version: 2 })
    })));
    expect(unsupported.read(lessons)).toEqual({ ok: false, error: "unsupported-version" });
  });
});
