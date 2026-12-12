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
});
