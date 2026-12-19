import { describe, expect, it } from "vitest";
import { bidiSegments } from "./bidi-text.component";

function joinAll(text: string) {
  return bidiSegments(text).map(segment => segment.text).join("");
}

function isolatedTexts(text: string) {
  return bidiSegments(text).filter(segment => segment.isolate).map(segment => segment.text);
}

describe("bidiSegments", () => {
  it("preserves input text losslessly for mixed, pure Arabic, pure English, and empty inputs", () => {
    const samples = [
      "",
      "اختر الإجابة الصحيحة.",
      "Use CSS with e.Id and LEFT JOIN.",
      "دور على عنوان يبدأ بـ CSS.",
      "مسار C# مع SQL.",
      "حوّل movies$ إلى Signal.",
      "اعرض العمودين Title، Price.",
      "استخدم LEFT JOIN.",
      "رتّب حسب e.Id.",
      "قيمة ابتدائية [].",
      "استخدم =.",
      "اكتب <label for=\"email\">Name</label> هنا.",
      "اضبط display: block; على .target.",
      "افتح (C#) وجرّب .NET.",
      "اربط @name في جدول Registrations."
    ];
    for (const sample of samples) {
      expect(joinAll(sample)).toBe(sample);
    }
  });

  it("isolates code and Latin tokens while keeping trailing sentence punctuation outside <bdi>", () => {
    expect(bidiSegments("دور على عنوان يبدأ بـ CSS.")).toEqual([
      { text: "دور على عنوان يبدأ بـ ", isolate: false },
      { text: "CSS", isolate: true },
      { text: ".", isolate: false }
    ]);
    expect(isolatedTexts("C# مع SQL")).toEqual(["C#", "SQL"]);
    expect(isolatedTexts("حوّل movies$ إلى Signal.")).toEqual(["movies$", "Signal"]);
    expect(bidiSegments("اعرض Title، Price.")).toEqual([
      { text: "اعرض ", isolate: false },
      { text: "Title", isolate: true },
      { text: "، ", isolate: false },
      { text: "Price", isolate: true },
      { text: ".", isolate: false }
    ]);
    expect(bidiSegments("استخدم LEFT JOIN.")).toEqual([
      { text: "استخدم ", isolate: false },
      { text: "LEFT JOIN", isolate: true },
      { text: ".", isolate: false }
    ]);
    expect(bidiSegments("رتّب حسب e.Id.")).toEqual([
      { text: "رتّب حسب ", isolate: false },
      { text: "e.Id", isolate: true },
      { text: ".", isolate: false }
    ]);
    expect(bidiSegments("قيمة ابتدائية [].")).toEqual([
      { text: "قيمة ابتدائية ", isolate: false },
      { text: "[]", isolate: true },
      { text: ".", isolate: false }
    ]);
    expect(bidiSegments("استخدم =.")).toEqual([
      { text: "استخدم ", isolate: false },
      { text: "=", isolate: true },
      { text: ".", isolate: false }
    ]);
  });

  it("keeps leading dot for CSS selectors and .NET while peeling unmatched parentheses", () => {
    expect(isolatedTexts("اكتب على .target.")).toEqual([".target"]);
    expect(isolatedTexts("ميزة في .NET الحديثة.")).toEqual([".NET"]);
    expect(bidiSegments("تعلم (C#) بسرعة.")).toEqual([
      { text: "تعلم (", isolate: false },
      { text: "C#", isolate: true },
      { text: ") بسرعة.", isolate: false }
    ]);
  });

  it("keeps pure Arabic and pure English unsegmented", () => {
    expect(bidiSegments("اختر الإجابة الصحيحة.")).toEqual([
      { text: "اختر الإجابة الصحيحة.", isolate: false }
    ]);
    expect(bidiSegments("Use LEFT JOIN with e.Id.")).toEqual([
      { text: "Use LEFT JOIN with e.Id.", isolate: false }
    ]);
  });
});
