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

  it("peels trailing '(' before Arabic parentheticals, isolates standalone C# in RTL, and isolates numeric sequences", () => {
    const bookSearch = "كمّل الاستعلام بـ CSS (سيب سطر SELECT Title, Price كما هو).";
    expect(joinAll(bookSearch)).toBe(bookSearch);
    expect(isolatedTexts(bookSearch)).toEqual(["CSS", "SELECT Title, Price"]);
    expect(bidiSegments(bookSearch)).toEqual([
      { text: "كمّل الاستعلام بـ ", isolate: false },
      { text: "CSS", isolate: true },
      { text: " (سيب سطر ", isolate: false },
      { text: "SELECT Title, Price", isolate: true },
      { text: " كما هو).", isolate: false }
    ]);

    const bridge = "اربط جدول LibraryBooks (باسم مستعار e) مع جدول Shelves (باسم مستعار g).";
    expect(joinAll(bridge)).toBe(bridge);
    expect(isolatedTexts(bridge)).toEqual(["LibraryBooks", "e", "Shelves", "g"]);

    const cte = "باسم Paid (عبر WITH).";
    expect(joinAll(cte)).toBe(cte);
    expect(isolatedTexts(cte)).toEqual(["Paid", "WITH"]);

    expect(bidiSegments("C#", true)).toEqual([{ text: "C#", isolate: true }]);
    expect(bidiSegments("C#", false)).toEqual([{ text: "C#", isolate: false }]);
    expect(bidiSegments("Stopped.", true)).toEqual([{ text: "Stopped.", isolate: true }]);
    expect(bidiSegments("Check unavailable. Retry.", true)).toEqual([{ text: "Check unavailable. Retry.", isolate: true }]);

    const csharpCard = "اعرف عدد نسخ كتاب من برنامج C#";
    expect(joinAll(csharpCard)).toBe(csharpCard);
    expect(isolatedTexts(csharpCard)).toEqual(["C#"]);

    const nums = "مع أول مدخل («1 -2 3») المفروض الناتج يكون «1,3».";
    expect(joinAll(nums)).toBe(nums);
    expect(isolatedTexts(nums)).toEqual(["1 -2 3", "1,3"]);
  });
});
