import { describe, expect, it } from "vitest";
import { parseCourseCatalog, parseCourseDocument } from "./curriculum";

const catalogEntry = (track: string) => ({
  track,
  title: `${track} path`,
  description: `${track} description`,
  titleEn: `${track} learning path`,
  descriptionEn: `${track} course`,
  totalLessons: 1
});

describe("curriculum data parsing", () => {
  it("requires each track exactly once and returns canonical track order", () => {
    const catalog = parseCourseCatalog({
      version: 1,
      tracks: ["csharp", "html", "css", "js", "database", "angular"].map(catalogEntry)
    });

    expect(catalog.map(course => course.track)).toEqual(["html", "css", "js", "database", "angular", "csharp"]);
    expect(() => parseCourseCatalog({
      version: 1,
      tracks: ["html", "html", "js", "database", "angular", "csharp"].map(catalogEntry)
    })).toThrow("Duplicate course track");
  });

  it("rejects a course whose declared count does not match its lesson records", () => {
    expect(() => parseCourseDocument({
      track: "html",
      title: "HTML",
      description: "HTML path",
      totalLessons: 2,
      lessons: [{ id: "html-01", title: "First lesson", steps: [] }]
    }, "html")).toThrow("Invalid course data");
  });

  it("preserves lesson IDs and real instructional content", () => {
    const course = parseCourseDocument({
      track: "html",
      title: "HTML",
      description: "HTML path",
      totalLessons: 1,
      lessons: [{
        id: "html-01",
        legacyId: "html:0",
        title: "Document structure",
        concept: "A real concept.",
        whyUse: "A real reason.",
        code: "<main>Learn</main>",
        steps: [{
          id: "step-1",
          title: "Build",
          objective: "Create a main element.",
          instruction: "Add the main element.",
          task: "Write the element."
        }]
      }]
    }, "html");

    expect(course.lessons[0]?.id).toBe("html-01");
    expect(course.lessons[0]?.legacyId).toBe("html:0");
    expect(course.lessons[0]?.concept).toBe("A real concept.");
    expect(course.lessons[0]?.steps[0]?.task).toBe("Write the element.");
  });
});
