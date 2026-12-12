import { describe, expect, it } from "vitest";
import { parseLocalePack } from "../../core/services/curriculum-locale.service";
import { lessonLocaleKey } from "./curriculum-locale";

describe("curriculum locale data", () => {
  it("uses the legacy curriculum hash so existing translations remain addressable", () => {
    expect(lessonLocaleKey("مقدمة في HTML وبنية صفحات الويب")).toBe("e8d2a929f9c2050d");
    expect(lessonLocaleKey("الفكرة `color` خطوة")).toBe(lessonLocaleKey("الفكرة color خطوة"));
  });

  it("accepts versioned string dictionaries and rejects malformed packs", () => {
    expect(parseLocalePack({ version: 1, strings: { example: "Example" } })).toEqual({
      version: 1,
      strings: { example: "Example" }
    });
    expect(() => parseLocalePack({ version: 2, strings: {} })).toThrow("Invalid English curriculum pack");
    expect(() => parseLocalePack({ version: 1, strings: { invalid: 42 } })).toThrow("Invalid English curriculum translation");
  });
});
