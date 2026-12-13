import { describe, expect, it } from "vitest";
import {
  parseLearnerGrowthResume,
  parseLearnerProfileCard,
  parseLearnerState
} from "./learner-records";

describe("legacy learner record read models", () => {
  it("normalizes counters and lesson positions without changing the saved state", () => {
    const raw = {
      statsVersion: 0,
      lessons: 4,
      examples: 12,
      fixes: 3,
      minutes: 18,
      course: "html",
      htmlLesson: 4,
      cssLesson: "2",
      privateExtension: { retained: true }
    };

    expect(parseLearnerState(raw)).toMatchObject({
      counters: { lessons: 0, examples: 0, fixes: 0, minutes: 0 },
      course: "html",
      hasCourse: true,
      lessonIndices: { html: 4, css: null, js: 0, database: 0 },
      raw
    });
    expect(raw.lessons).toBe(4);
    expect(parseLearnerState({
      statsVersion: 2,
      lessons: 1.5,
      examples: 1_000_001,
      fixes: 0,
      minutes: -1
    })?.counters).toEqual({ lessons: 0, examples: 1_000_000, fixes: 0, minutes: 0 });
    expect(parseLearnerState(["not", "a", "record"])).toBeNull();
  });

  it("reads only the resume completion projection and rejects malformed completion lists", () => {
    const raw = { completed: ["html:0", { legacy: "uninterpreted" }], drafts: { "html:0": "preserved" } };
    const parsed = parseLearnerGrowthResume(raw);

    expect(parsed).toEqual({ ok: true, value: { raw, completed: raw.completed } });
    expect(parseLearnerGrowthResume(null)).toEqual({ ok: true, value: null });
    expect(parseLearnerGrowthResume({ completed: "html:0" })).toEqual({ ok: false });
  });

  it("normalizes the profile card using the legacy field limits and defaults", () => {
    const card = parseLearnerProfileCard({
      name: "N".repeat(45),
      role: "R".repeat(60),
      about: "A".repeat(190),
      color: "ocean",
      image: "data:image/png;base64,YQ==",
      step: 2.9,
      completed: true,
      privateExtension: "retained"
    });

    expect(card).toEqual({
      name: "N".repeat(40),
      role: "R".repeat(55),
      about: "A".repeat(180),
      color: "ocean",
      image: "data:image/png;base64,YQ==",
      step: 2,
      completed: true,
      privateExtension: "retained"
    });
    expect(parseLearnerProfileCard({
      color: "unknown",
      image: "data:image/svg+xml;base64,YQ==",
      step: 99
    })).toMatchObject({ color: "forest", image: "", step: 3, completed: false });
  });
});
