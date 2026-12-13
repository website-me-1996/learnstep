import { describe, expect, it } from "vitest";
import { LearnerResumeService } from "./learner-resume.service";
import { LearnerStorageService } from "./learner-storage.service";

function reader(entries: Record<string, string> = {}) {
  const values = new Map(Object.entries(entries));
  return new LearnerResumeService(new LearnerStorageService({
    getItem: key => values.get(key) ?? null
  }));
}

describe("learner resume read model", () => {
  it("maps a saved core-course lesson to its legacy ID and completion state without writing", () => {
    const storage = reader({
      "khotwa-v1": JSON.stringify({ course: "css", cssLesson: 3 }),
      "khotwa-growth-v1": JSON.stringify({ completed: ["css:3"] })
    });

    expect(storage.selection()).toEqual({
      ok: true,
      value: { kind: "lesson", track: "css", legacyId: "css:3", completed: true }
    });
  });

  it("uses the special-course route when the old application saved Angular or C#", () => {
    expect(reader({
      "khotwa-v1": JSON.stringify({ course: "html", resumeTrack: "angular" })
    }).selection()).toEqual({
      ok: true,
      value: { kind: "track", track: "angular" }
    });
  });

  it("returns no resume target when no old state exists", () => {
    expect(reader().selection()).toEqual({ ok: true, value: null });
  });

  it("reports malformed and out-of-range state rather than constructing a guessed target", () => {
    expect(reader({ "khotwa-v1": JSON.stringify({ course: "html", htmlLesson: -1 }) }).selection())
      .toEqual({ ok: false, error: "invalid-resume-state" });
    expect(reader({ "khotwa-v1": JSON.stringify({ course: "unknown" }) }).selection())
      .toEqual({ ok: false, error: "invalid-resume-state" });
  });

  it("reports a malformed completion record instead of assuming the lesson is unfinished", () => {
    expect(reader({
      "khotwa-v1": JSON.stringify({ course: "html", htmlLesson: 0 }),
      "khotwa-growth-v1": JSON.stringify({ completed: "html:0" })
    }).selection()).toEqual({ ok: false, error: "invalid-resume-growth" });
  });
});

it("resumes special sessions only with a matching track", () => {
  const select = (track:string) => reader({"khotwa-v1":JSON.stringify({
    resumeTrack:"csharp", resumeSpecial:{track,lessonId:"first"}
  })}).selection();
  expect(select("csharp")).toEqual({ok:true,value:{kind:"track",track:"csharp",lessonId:"first"}});
  expect(select("angular")).toEqual({ok:true,value:{kind:"track",track:"csharp"}});
});
