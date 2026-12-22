// Zero-hallucination multi-angle re-explanation engine.
// Cycles across 3 genuinely distinct, curriculum-grounded angles using the exact
// diagnosis of the learner's attempt — never inventing facts or spoiling answers.

import type { DiagnosticAttemptInput, NativeCodeDiagnosis } from "./native-code-diagnostics";
import type { Topic } from "../../features/adaptive/adaptive";

export interface ReexplanationAngle {
  index: 0 | 1 | 2;
  label: readonly [string, string];
  text: readonly [string, string];
}

const SKILL_ANALOGIES: Partial<Record<Topic, readonly [string, string]>> = {
  loop: [
    "الحلقة زي سلّم: بتبدأ من درجة معيّنة، وكل مرة بتسأل «لسه ما وصلتش للآخر؟» قبل ما تطلع الدرجة اللي بعدها.",
    "A loop is like a staircase: you start on one step and check 'have I reached the limit yet?' before taking the next step."
  ],
  index: [
    "الفهارس في البرمجة بتبدأ من 0 مش 1 — يعني أول عنصر هو 0 وآخر عنصر هو (الطول - 1).",
    "Programming indices start at 0, not 1 — so the first item is index 0 and the last item is (length - 1)."
  ],
  assign: [
    "المتغير زي صندوق عليه اسم؛ علامة `=` بتحط قيمة جديدة جوا الصندوق، وعلامة `+=` بتزود على اللي جواه.",
    "A variable is a labeled box: `=` replaces what is inside, while `+=` adds onto the existing value."
  ],
  branch: [
    "الشرط `if` زي مفترق طرق: لو الإجابة true بتمشي في طريق، ولو false بتمشي في طريق `else`.",
    "An `if` branch is a fork in the road: true takes the first path, and false takes the `else` path."
  ],
  func: [
    "الدالة زي آلة بتاخد مدخلات وتسلّمك ناتج بـ `return` — الطباعة للعرض فقط، أما `return` فهو اللي بيرجّع النتيجة.",
    "A function is a machine that takes inputs and hands back a result with `return` — printing only displays text."
  ],
  join: [
    "الـ `JOIN` زي ربط بطاقة الطالب بملف القسم عن طريق رقم القسم المشترك في شرط `ON`.",
    "A SQL `JOIN` links two tables by matching a shared key column in the `ON` condition."
  ],
  filter: [
    "`WHERE` زي مصفاة بتمشي صف صف على الجدول وتعدّي بس الصفوف اللي شرطها true.",
    "`WHERE` acts like a sieve checking each row one by one and keeping only rows that match."
  ],
  aggregate: [
    "`GROUP BY` بيقسّم الصفوف لمجموعات الأول، وبعدين `COUNT/SUM/AVG` تحسب رقم لكل مجموعة، و`HAVING` تصفّي المجموعات.",
    "`GROUP BY` forms groups first, aggregates (`COUNT/SUM/AVG`) compute one summary per group, and `HAVING` filters groups."
  ],
  order: [
    "`ORDER BY` بيرتّب الصفوف (`ASC` تصاعدي و`DESC` تنازلي)، وبعد الترتيب `LIMIT` ياخد أول عدد مطلوب.",
    "`ORDER BY` sorts rows (`ASC` or `DESC`), and then `LIMIT` keeps the first N rows."
  ],
  html: [
    "`id` زي رقم قومي لعنصر واحد فقط في الصفحة، أما `class` فزي اسم فصل يقدر يشترك فيه أكتر من عنصر.",
    "An `id` is a unique identifier for one element, whereas a `class` can be shared across many elements."
  ],
  css: [
    "`padding` مسافة جوا حدود العنصر (حوالين النص)، أما `margin` فهي المسافة برّه الحدود بينه وبين جيرانه.",
    "`padding` is breathing room inside the border around content; `margin` is outer space separating neighbors."
  ],
  flexgrid: [
    "Flexbox بيرتّب العناصر في اتجاه واحد (صف أو عمود)، أما Grid فبيرتّبهم في شبكة صفوف وأعمدة معًا.",
    "Flexbox lays out items along one axis (row or column), while CSS Grid arranges both rows and columns together."
  ],
  binding: [
    "في Angular، `{{ name }}` بتعرض قيمة الخاصية في النص، و`[prop]` بتربط خاصية، و`(click)` بتستجيب للحدث.",
    "In Angular, `{{ name }}` renders text interpolation, `[prop]` binds a property, and `(click)` listens to events."
  ],
  signal: [
    "الـ `signal` زي عدّاد ذكي: تقرأ قيمته بـ `count()` وتحدّثها بـ `count.set(...)` فيحدّث الواجهة تلقائيًا.",
    "A `signal` is reactive state: read it with `count()` and update it with `count.set(...)` to refresh the UI automatically."
  ]
};

const PARALLEL_EXAMPLES: Record<string, readonly [string, string]> = {
  html: [
    "مثال موازٍ (بأسماء مختلفة): `<p id=\"note\">أهلًا</p>` — وسم فتح، خاصية داخل علامتي تنصيص، نص، ثم وسم إغلاق مطابق.",
    "Parallel mini-example: `<p id=\"note\">Hello</p>` — opening tag, quoted attribute, content, then matching closing tag."
  ],
  css: [
    "مثال موازٍ (بأسماء مختلفة): `.box { color: navy; padding: 12px; }` — محدّد، قوسين `{ }`، خاصية ثم `:` ثم قيمة ثم `;`.",
    "Parallel mini-example: `.box { color: navy; padding: 12px; }` — selector, braces `{ }`, property, `:`, value, then `;`."
  ],
  js: [
    "مثال موازٍ (بأسماء مختلفة): `let total = 0; for (let k = 0; k < 3; k++) { total += k; }` — عدّاد يبدأ من 0 ويقف قبل الحد مع `+=`.",
    "Parallel mini-example: `let total = 0; for (let k = 0; k < 3; k++) { total += k; }` — starts at 0, stops before limit, accumulates with `+=`."
  ],
  database: [
    "مثال موازٍ (بأسماء مختلفة): `SELECT TeamID, COUNT(*) FROM Players WHERE Active = 1 GROUP BY TeamID HAVING COUNT(*) >= 2 ORDER BY TeamID DESC;`",
    "Parallel mini-example: `SELECT TeamID, COUNT(*) FROM Players WHERE Active = 1 GROUP BY TeamID HAVING COUNT(*) >= 2 ORDER BY TeamID DESC;`"
  ],
  csharp: [
    "مثال موازٍ (بأسماء مختلفة): `double avg = 5.0 / 2; Console.WriteLine(avg);` — نوع مناسب، فاصلة منقوطة `;`، وحالة حروف دقيقة.",
    "Parallel mini-example: `double avg = 5.0 / 2; Console.WriteLine(avg);` — matching numeric type, semicolon `;`, and exact PascalCase."
  ],
  angular: [
    "مثال موازٍ (بأسماء مختلفة): `interface Ticket { label: string; cost: number; }` ثم في القالب `{{ ticket.label }}`.",
    "Parallel mini-example: `interface Ticket { label: string; cost: number; }` and in the template `{{ ticket.label }}`."
  ]
};

export function isReexplainRequest(query: string): boolean {
  const s = query
    .toLowerCase()
    .replace(/[ًٌٍَُِّْـ]/g, "")
    .replace(/[أإآ]/g, "ا")
    .replace(/ى/g, "ي")
    .trim();
  if (!s) return false;
  return (
    /بطريق[ةه] تاني[ةه]|بشكل تاني|بسطها|ببساط[ةه]|بالمصري|توضيح اكتر|وضح اكتر|وضحلي اكتر|لسه مش فاهم|مش فاهم بردو|مش فاهم تاني|اشرح تاني|قولها تاني|عيد الشرح|مثال تاني|اديني مثال|هات مثال|وريني مثال/.test(s) ||
    /another way|explain simply|simpler|simple words|still confused|don'?t get it|dont get it|break it down|re-?explain|explain again|give me an example|show me an example|walk me through/.test(s)
  );
}

export function buildReexplanations(
  attempt: DiagnosticAttemptInput,
  diagnosis: NativeCodeDiagnosis
): readonly [ReexplanationAngle, ReexplanationAngle, ReexplanationAngle] {
  const lineAr = diagnosis.lineNumber ? `في السطر ${diagnosis.lineNumber}` : "في محاولتك الحالية";
  const lineEn = diagnosis.lineNumber ? `on line ${diagnosis.lineNumber}` : "in your current attempt";

  // Angle 0: Plain-language direct breakdown (what went wrong + single focused action)
  const simpleAr = `ببساطة (${lineAr}): ${diagnosis.tier1[0]}\nالمطلوب تعديله الآن: ${diagnosis.tier2[0]}`;
  const simpleEn = `In simple terms (${lineEn}): ${diagnosis.tier1[1]}\nNext single edit: ${diagnosis.tier2[1]}`;

  // Angle 1: Concrete analogy + visual map (never repeat tier2/styleTip verbatim!)
  const trackFallbackAnalogy: Record<string, readonly [string, string]> = {
    angular: [
      "ملف النموذج في TypeScript زي بطاقة تعريف جاهزة؛ `export const` بيسمح لبقية المكونات تقرأ القيمة الثابتة بأمان.",
      "A TypeScript model file is a shared contract; `export const` exposes a typed constant so other components can import it safely."
    ],
    database: [
      "الاستعلام زي تصفية جدول إكسل بالترتيب: تختار الجدول (FROM)، ثم تصفّي الصفوف (WHERE)، ثم تعرض الأعمدة (SELECT).",
      "A SQL query works like filtering a spreadsheet in order: pick the table (FROM), filter rows (WHERE), then choose columns (SELECT)."
    ],
    csharp: [
      "في C# كل متغير له نوع صارم مكتوب قبله؛ المترجم يراجع النوع والفاصلة المنقوطة قبل التشغيل.",
      "In C#, every variable has a strict compile-time type; the compiler verifies types and semicolons before running."
    ]
  };
  const analogy =
    diagnosis.analogy ??
    (diagnosis.skill ? SKILL_ANALOGIES[diagnosis.skill] : null) ??
    trackFallbackAnalogy[attempt.track] ??
    null;
  const visualAr = analogy
    ? `تشبيه يقرّب الفكرة: ${analogy[0]}`
    : `خريطة سريعة (${lineAr}): قارن بين ما هو مطلوب إضافته وبين ما هو مكتوب فعليًا في المحرر خطوة بخطوة.`;
  const visualEn = analogy
    ? `Analogy to make it click: ${analogy[1]}`
    : `Quick map (${lineEn}): compare what the step asks to add against what is currently in the editor.`;

  // Angle 2: Step-by-step mental execution ("يا كمبيوتر") + parallel mini-example
  const parallel = PARALLEL_EXAMPLES[attempt.track] ?? PARALLEL_EXAMPLES["js"];
  const traceAr = `${diagnosis.styles.steps[0]}\n${parallel[0]}`;
  const traceEn = `${diagnosis.styles.steps[1]}\n${parallel[1]}`;

  return [
    { index: 0, label: ["شرح مبسّط", "Simple breakdown"], text: [simpleAr, simpleEn] },
    { index: 1, label: ["تشبيه وخريطة بصرية", "Analogy & visual map"], text: [visualAr, visualEn] },
    { index: 2, label: ["تتبّع ومثال موازٍ", "Step trace & parallel example"], text: [traceAr, traceEn] }
  ];
}
