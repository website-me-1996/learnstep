import { describe, expect, it } from "vitest";
import { parseLearnerCsharpProgress } from "./learner-csharp-progress";

const lessons = [
  {
    id: "csharp-one",
    revision: 4,
    steps: [{ id: "setup" }, { id: "input", stdin: "default" }]
  },
  { id: "csharp-two", revision: 1, steps: [{ id: "start" }] }
];

describe("legacy C# learner-progress parser", () => {
  it("normalizes the known curriculum records and retains the original payload", () => {
    const raw = {
      version: 1,
      activeLessonId: "csharp-one",
      lessons: {
        "csharp-one": {
          revision: 4,
          step: 10,
          furthest: 1,
          drafts: { setup: "code", input: "stdin code", unrelated: "discarded from the view" },
          verified: { setup: true, input: false },
          completed: true,
          artifact: { code: "final code", output: "ok" },
          stdin: "name",
          stdinDrafts: { input: "prepared", setup: "not an input step" }
        }
      },
      privateExtension: { retained: true }
    };

    const parsed = parseLearnerCsharpProgress(raw, lessons);
    expect(parsed).toMatchObject({
      ok: true,
      value: {
        raw,
        progress: {
          version: 1,
          activeLessonId: "csharp-one",
          lessons: {
            "csharp-one": {
              revision: 4,
              step: 1,
              furthest: 1,
              drafts: { setup: "code", input: "stdin code" },
              verified: { setup: true },
              completed: true,
              artifact: { code: "final code", output: "ok" },
              stdin: "name",
              stdinDrafts: { input: "prepared" }
            }
          }
        }
      }
    });
    expect(raw.lessons["csharp-one"].drafts.unrelated).toBe("discarded from the view");
  });

  it("resets revision-specific verification but preserves compatible drafts and input", () => {
    const parsed = parseLearnerCsharpProgress({
      version: 1,
      activeLessonId: "removed-lesson",
      lessons: {
        "csharp-one": {
          revision: 3,
          step: 1,
          furthest: 1,
          drafts: { setup: "keep draft" },
          verified: { setup: true },
          completed: true,
          artifact: { code: "stale artifact", output: "old output" },
          stdin: "keep input",
          stdinDrafts: { input: "keep per-step input" }
        }
      }
    }, lessons);

    expect(parsed).toMatchObject({
      ok: true,
      value: {
        progress: {
          activeLessonId: "csharp-one",
          lessons: {
            "csharp-one": {
              step: 0,
              furthest: 0,
              drafts: { setup: "keep draft" },
              verified: {},
              completed: false,
              artifact: null,
              stdin: "keep input",
              stdinDrafts: { input: "keep per-step input" }
            }
          }
        }
      }
    });
  });

  it("reports invalid stored versions and incomplete curriculum references", () => {
    expect(parseLearnerCsharpProgress({ version: 2 }, lessons)).toEqual({
      ok: false,
      error: "unsupported-version"
    });
    expect(parseLearnerCsharpProgress({ version: 1 }, [])).toEqual({
      ok: false,
      error: "invalid-curriculum"
    });
    expect(parseLearnerCsharpProgress([], lessons)).toEqual({
      ok: false,
      error: "invalid-record"
    });
    expect(parseLearnerCsharpProgress({ version: 1, lessons: [] }, lessons)).toEqual({
      ok: false,
      error: "invalid-record"
    });
  });
});
