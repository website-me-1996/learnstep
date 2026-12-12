import { describe, expect, it } from "vitest";
import { parseLearnerGrowth } from "./learner-growth";

describe("legacy learner growth projection", () => {
  it("normalizes daily challenge, idea queue, and snapshots while retaining the original record", () => {
    const raw = {
      daily: { day: "2026-03-08", completed: true, topic: "T".repeat(110), result: "done" },
      ideaQueue: [
        { id: "idea-a", text: "  Add a card  ", course: "csharp", topicIndex: 2.8, starterCode: "S".repeat(2100), createdAt: "today", tried: true },
        { id: "", text: "   ", course: "css" }
      ],
      tinkerSnapshots: [
        { id: "snap-a", title: "  My experiment ", course: "angular", code: "C".repeat(2100), note: "N".repeat(170), createdAt: "today" }
      ],
      privateExtension: { retained: true }
    };

    expect(parseLearnerGrowth(raw)).toMatchObject({
      ok: true,
      value: {
        raw,
        daily: { day: "2026-03-08", completed: true, topic: "T".repeat(100), result: "done" },
        ideaQueue: [{
          id: "idea-a",
          text: "Add a card",
          course: "csharp",
          topicIndex: 2,
          starterCode: "S".repeat(2000),
          createdAt: "today",
          tried: true
        }],
        tinkerSnapshots: [{
          id: "snap-a",
          title: "My experiment",
          course: "angular",
          code: "C".repeat(2000),
          note: "N".repeat(160),
          createdAt: "today"
        }]
      }
    });
    expect(raw.ideaQueue[0].starterCode).toHaveLength(2100);
  });

  it("applies legacy defaults for invalid optional collections and fields", () => {
    expect(parseLearnerGrowth({
      daily: { day: "not-a-date", completed: "yes", topic: 4, result: null },
      ideaQueue: [{ text: " idea ", course: "unknown", topicIndex: -1 }],
      tinkerSnapshots: [{ code: "  ", course: "js" }]
    })).toMatchObject({
      ok: true,
      value: {
        daily: { day: "", completed: false, topic: "", result: "" },
        ideaQueue: [{ id: "idea-0", text: "idea", course: "html", topicIndex: 0 }],
        tinkerSnapshots: []
      }
    });
    expect(parseLearnerGrowth(null)).toEqual({ ok: false });
    expect(parseLearnerGrowth([])).toEqual({ ok: false });
  });

  it("keeps the most recent twelve items in source order", () => {
    const ideas = Array.from({ length: 14 }, (_, index) => ({ id: `idea-${index}`, text: `idea ${index}` }));
    const snapshots = Array.from({ length: 14 }, (_, index) => ({ id: `snap-${index}`, code: `code ${index}` }));

    expect(parseLearnerGrowth({ ideaQueue: ideas, tinkerSnapshots: snapshots })).toMatchObject({
      ok: true,
      value: {
        ideaQueue: Array.from({ length: 12 }, (_, index) => ({ id: `idea-${index + 2}` })),
        tinkerSnapshots: Array.from({ length: 12 }, (_, index) => ({ id: `snap-${index + 2}` }))
      }
    });
  });

  it("applies legacy limits to project parts, todos, and valid gallery images", () => {
    const raw = {
      projectParts: Array.from({ length: 601 }, (_, index) => ({
        id: `part-${index}`,
        label: "L".repeat(110),
        course: index === 600 ? "angular" : "css",
        objective: "O".repeat(250),
        code: "C".repeat(1300),
        note: "N".repeat(190)
      })),
      projectData: {
        todos: [...Array.from({ length: 61 }, (_, index) => `T${index}`), 42],
        note: "M".repeat(510),
        gallery: [
          ...Array.from({ length: 5 }, (_, index) => ({
            id: `photo-${index}`,
            src: `data:image/jpeg;base64,${index}`,
            alt: "A".repeat(110),
            caption: "C".repeat(70)
          })),
          { id: "too-large", src: `data:image/jpeg;base64,${"x".repeat(80_001)}` },
          { id: "wrong-type", src: "data:image/png;base64,YQ==" }
        ],
        pageSection: { title: "P".repeat(70), description: "D".repeat(250) }
      }
    };
    const result = parseLearnerGrowth(raw);

    expect(result).toMatchObject({
      ok: true,
      value: {
        projectParts: Array.from({ length: 600 }, (_, index) => ({
          id: `part-${index + 1}`,
          label: "L".repeat(100),
          course: index === 599 ? "" : "css",
          objective: "O".repeat(240),
          code: "C".repeat(1200),
          note: "N".repeat(180)
        })),
        projectData: {
          todos: Array.from({ length: 60 }, (_, index) => `T${index + 1}`),
          note: "M".repeat(500),
          gallery: Array.from({ length: 4 }, (_, index) => ({
            id: `photo-${index + 1}`,
            src: `data:image/jpeg;base64,${index + 1}`,
            alt: "A".repeat(100),
            caption: "C".repeat(60)
          })),
          pageSection: { title: "P".repeat(60), description: "D".repeat(240) }
        }
      }
    });
    expect(raw.projectParts).toHaveLength(601);
  });

  it("uses the legacy project defaults when nested project data is malformed", () => {
    expect(parseLearnerGrowth({
      projectData: {
        todos: "not-an-array",
        note: 12,
        gallery: [{ src: "invalid" }],
        pageSection: []
      }
    })).toMatchObject({
      ok: true,
      value: {
        projectParts: [],
        projectData: {
          todos: [],
          note: "",
          gallery: [],
          pageSection: {
            title: "ما أتعلمه الآن",
            description: "أبني صفحة شخصية خطوة خطوة."
          }
        }
      }
    });
  });
});
