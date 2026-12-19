// Concept retrieval & rich bilingual (Arabic/Egyptian + English) Q&A grounded
// in all 614 lessons. The host owns grading; zero hallucination.
import { catalog } from "./intelligence-catalog";
import { isReexplainRequest } from "../../core/services/reexplain";

export type Lesson = {
  id: string;
  title: string;
  concept: string;
  track: string;
  skill?: string;
};

export const labs: Record<string, string[]> = {
  "html-25-id": [
    "HTML",
    "أنشئ div بمعرّف question.",
    '<div class="question"></div>',
    '<div id="question"></div>',
    "المعرّف id يميّز عنصرًا واحدًا في الصفحة. يمكن لعدة عناصر مشاركة class، ويمكن للعنصر أن يحمل الاثنين.",
    '<p id="intro" class="note">أهلًا</p>',
    "An id uniquely identifies a single element on the page. Multiple elements can share a class, and one element can carry both."
  ],
  "css-07-colors": [
    "CSS",
    "اكتب تصريحًا واحدًا يجعل لون النص أحمر.",
    "background-color: red;",
    "color: red;",
    "لون الحروف يتغيّر بخاصية color. الخلفية لها خاصية منفصلة.",
    "color: blue;",
    "Text color is controlled by the color property, whereas element background uses background-color."
  ],
  "js-23-js-for-loop": [
    "JavaScript",
    "اكتب حلقة for تبدأ من صفر وتطبع 0 ثم 1 ثم 2 باستخدام console.log وزيادة بمقدار واحد وشرط < أو <=.",
    "for(let i=0;i<=3;i++){console.log(i)}",
    "for(let i=0;i<3;i++){console.log(i)}",
    "يا كمبيوتر، اختبر الشرط قبل كل طباعة. أول مرة يفشل فيها الشرط تتوقف الحلقة.",
    "for(let n=1;n<3;n++){console.log(n)}",
    "Check the loop condition before each iteration. As soon as the condition becomes false, the loop stops."
  ],
  "database-069-inner-join": [
    "SQL",
    "أكمل شرط ON بمساواة DepartmentID في Students وفي Departments. استخدم اسمي الجدولين كاملين.",
    "Students.DepartmentID = Departments.ID",
    "Students.DepartmentID = Departments.DepartmentID",
    "يا كمبيوتر، لكل طالب ابحث عن القسم الذي يحمل نفس رقم القسم. مع INNER JOIN يختفي الطالب إن لم يوجد تطابق.",
    "Employees.BranchID = Branches.BranchID",
    "For each row in Students, match the row in Departments with the same DepartmentID. INNER JOIN keeps only matched rows."
  ],
  "csharp-49-for-header": [
    "C#",
    "اكتب رأس for فقط. استخدم int وعدّادًا يبدأ من صفر ويزيد بواحد مع ++ ويتوقف قبل 3.",
    "for(int i=1;i<3;i++)",
    "for(int i=0;i<3;i++)",
    "يا كمبيوتر، عيّن قيمة البداية مرة واحدة. اختبر الشرط ثم نفّذ جسم الحلقة وزِد العدّاد.",
    "for(int n=2;n<5;n++)",
    "Initialize the counter once, check the condition before each pass, run the loop body, then increment the counter."
  ],
  "ng-interpolation": [
    "Angular",
    "اعرض قيمة المتغير name باستخدام الاستيفاء فقط.",
    "{ name }",
    "{{ name }}",
    "القالب يقرأ قيمة المتغير بين زوجين من الأقواس المعقوفة. كتابة الاسم بين علامتي اقتباس تعرض نصًا ثابتًا.",
    "{{ title }}",
    "Angular interpolation reads a component property inside double curly braces {{ name }}. Wrapping it in quotes prints literal text."
  ]
};

export function norm(s: string) {
  return s
    .toLowerCase()
    .replace(/[ًٌٍَُِّْـ]/g, "")
    .replace(/[أإآ]/g, "ا")
    .replace(/ى/g, "ي");
}

const tokenList = (s: string) => new Set(norm(s).split(/[^\p{L}\d#+]+/u));
let index: { x: Lesson; title: Set<string>; body: Set<string> }[] | undefined;
let tracks: Set<string> | undefined;

const HAS_ARABIC = /[\u0600-\u06FF]/;

interface BilingualConcept {
  pattern: RegExp;
  tracks?: readonly string[];
  ar: string;
  en: string;
  example?: string;
}

const BILINGUAL_CONCEPTS: readonly BilingualConcept[] = [
  // HTML
  {
    pattern: /\bdiv\b.*\bspan\b|\bspan\b.*\bdiv\b/,
    tracks: ["html", "css"],
    ar: "`<div>` عنصر كتلي (block) ياخد عرض السطر كله لتجميع أقسام الصفحة، أما `<span>` فعنصر سطري (inline) لتنسيق كلمة أو جزء جوا سطر واحد.",
    en: "`<div>` is a block-level container that spans full width to group sections, while `<span>` is an inline wrapper for styling part of a line.",
    example: '<div class="card">السعر: <span class="badge">50</span></div>'
  },
  {
    pattern: /\bhref\b.*\bsrc\b|\bsrc\b.*\bhref\b/,
    tracks: ["html"],
    ar: "`href` للروابط الخارجية أو الصفحات في `<a>` و`<link>`، أما `src` فتُحضر ملفًا يُعرض داخل الصفحة مثل صورة `<img>` أو سكربت `<script>`.",
    en: "`href` points to a linked destination (`<a>`, `<link>`), while `src` embeds an external resource directly into the page (`<img>`, `<script>`).",
    example: '<a href="/about">عن المنصة</a>\n<img src="/logo.svg" alt="Learn Step">'
  },
  {
    pattern: /\bblock\b.*\binline\b|\binline\b.*\bblock\b|كتلي.*سطري|سطري.*كتلي/,
    tracks: ["html", "css"],
    ar: "العنصر الكتلي (`block` مثل `div` و`p`) يبدأ في سطر جديد ويمتد للعرض المتاح، أما السطري (`inline` مثل `span` و`a`) فيجلس جنب غيره في نفس السطر.",
    en: "Block elements (`div`, `p`) start on a new line and take available width; inline elements (`span`, `a`) flow side-by-side inside text."
  },
  {
    pattern: /\bsemantic\b|وسوم دلالي|دلالي[ةه]/,
    tracks: ["html"],
    ar: "الوسوم الدلالية مثل `<header>` و`<nav>` و`<main>` و`<article>` و`<footer>` بتشرح للمتصفح وقارئ الشاشة وظيفة كل جزء بدل استخدام `<div>` لكل شيء.",
    en: "Semantic elements (`<header>`, `<nav>`, `<main>`, `<article>`, `<footer>`) describe the meaning of each section for browsers and screen readers."
  },
  {
    pattern: /\blabel\b.*\bfor\b|\bfor\b.*\blabel\b|تسمي[ةه].*ادخال/,
    tracks: ["html"],
    ar: "اربط `<label for=\"email\">` بحقل `<input id=\"email\">` بنفس القيمة بالضبط؛ كده الضغط على التسمية يفعّل الحقل ويحسّن إتاحة الوصول.",
    en: "Match `<label for=\"email\">` with `<input id=\"email\">` using the exact same identifier so clicking the label focuses the input."
  },

  // CSS
  {
    pattern: /\bpadding\b.*\bmargin\b|\bmargin\b.*\bpadding\b|حشو.*هامش|هامش.*حشو|مساف[ةه].*داخلي.*خارجي/,
    tracks: ["css", "html"],
    ar: "`padding` مسافة داخلية بين المحتوى والحدود (`border`)، أما `margin` فمسافة خارجية تفصل العنصر عن العناصر المجاورة له.",
    en: "`padding` adds inner space between content and border; `margin` adds outer space separating the element from its neighbors.",
    example: ".card { padding: 16px; border: 1px solid #ccc; margin-bottom: 12px; }"
  },
  {
    pattern: /\bflex(?:box)?\b.*\bgrid\b|\bgrid\b.*\bflex(?:box)?\b|فلكس.*جريد|فليكس.*جريد/,
    tracks: ["css", "html"],
    ar: "`Flexbox` مثالي لترتيب العناصر في بُعد واحد (صف أو عمود)، أما `CSS Grid` فمثالي للشبكات ثنائية الأبعاد (صفوف وأعمدة معًا).",
    en: "Flexbox is designed for 1-dimensional layouts (a row or a column), while CSS Grid handles 2-dimensional layouts (rows and columns together)."
  },
  {
    pattern: /\bjustify-?content\b.*\balign-?items\b|\balign-?items\b.*\bjustify-?content\b/,
    tracks: ["css", "html"],
    ar: "`justify-content` يوزّع العناصر على المحور الرئيسي (أفقيًا في الصف)، بينما `align-items` يحاذيها على المحور المتعامد (رأسيًا في الصف).",
    en: "`justify-content` aligns items along the main axis (horizontal in a row), while `align-items` aligns them along the cross axis (vertical in a row)."
  },
  {
    pattern: /\bposition\b|تموضع|\brelative\b.*\babsolute\b|\babsolute\b.*\brelative\b/,
    tracks: ["css"],
    ar: "`position: relative` يحرّك العنصر نسبةً لمكانه الأصلي ويصلح كمرجع لأبنائه؛ `position: absolute` يضعه نسبةً لأقرب أب له `position` غير `static`.",
    en: "`position: relative` offsets an element from its normal spot and acts as a reference for children; `position: absolute` positions it relative to the nearest positioned ancestor."
  },
  {
    pattern: /\bspecificity\b|اسبق[ي]?[ةه]|اولوي[ةه].*محدد/,
    tracks: ["css"],
    ar: "عند تعارض قاعدتي CSS، الأسبقية للأكثر تحديدًا: `#id` أقوى من `.class`، و`.class` أقوى من اسم الوسم مثل `p`.",
    en: "When CSS rules conflict, the more specific selector wins: `#id` beats `.class`, and `.class` beats element tag selectors like `p`."
  },
  {
    pattern: /\bpadding\b|\bmargin\b|\bbox-?sizing\b/,
    tracks: ["css", "html"],
    ar: "في نموذج الصندوق (Box Model): المحتوى ثم `padding` (مسافة داخلية) ثم `border` ثم `margin` (مسافة خارجية). واستخدام `box-sizing: border-box` يجعل العرض يشمل الـ padding والحدود.",
    en: "In the CSS box model, padding is inner space between content and border, margin is outer space, and `box-sizing: border-box` includes padding and border inside width."
  },
  {
    pattern: /\bflex|\bjustify|\balign|\bgrid\b/,
    tracks: ["css", "html"],
    ar: "في Flexbox نستخدم `display: flex` مع `justify-content` للمحور الرئيسي و`align-items` للمتعامد، وفي Grid نستخدم `display: grid` مع `grid-template-columns` و`gap`.",
    en: "Flexbox arranges items along a single main axis (`justify-content`) and cross axis (`align-items`), while CSS Grid arranges items across both rows and columns."
  },
  {
    pattern: /\bselector\b|محددات|محدد\b/,
    tracks: ["css", "html"],
    ar: "المحدّد (Selector) يختار العنصر المراد تنسيقه: باسم الوسم (`p`) أو الفئة (`.card`) أو المعرّف (`#hero`).",
    en: "CSS selectors target elements (by tag, `.class`, or `#id`). When rules conflict, the more specific selector wins (ID > class > tag)."
  },
  {
    pattern: /\bclass\b|كلاس/,
    tracks: ["html", "css"],
    ar: "خاصية `class` في HTML بتجمع عدة عناصر تحت اسم واحد لتنسيقها معًا في CSS باستخدام `.className` (عكس `id` اللي بيميز عنصر واحد بس).",
    en: "In HTML and CSS, a `class` attribute groups one or more elements so you can style them together using a .class selector (unlike `id`, which identifies one unique element)."
  },

  // JavaScript
  {
    pattern: /\blet\b.*\bconst\b|\bconst\b.*\blet\b|\bvar\b.*\blet\b/,
    tracks: ["js", "angular"],
    ar: "استخدم `const` لما القيمة مش هتتعاد إسنادها، واستخدم `let` لما المتغير قيمته هتتغيّر (زي عدّاد حلقة أو مجموع). وتجنّب `var` لأن نطاقها القديم بيسبب أخطاء غير متوقعة.",
    en: "Use `const` for values that are never reassigned, and `let` for variables that change (like counters or totals). Avoid `var` because its function scoping causes bugs.",
    example: "const tax = 0.14;\nlet total = 0;\ntotal += 100;"
  },
  {
    pattern: /===.*==|==.*===|يساوي.*ثلاث|تلات.*يساوي|تساوي/,
    tracks: ["js", "angular"],
    ar: "`===` بتقارن القيمة **والنوع معًا** (الأدق والأفضل، مثل `5 === '5'` تعطي `false`)، أما `==` فتحوّل الأنواع تلقائيًا وقد تعطي نتائج مضلّلة.",
    en: "`===` checks both value and type (`5 === '5'` is `false`), while `==` coerces types automatically and can hide subtle bugs."
  },
  {
    pattern: /\bmap\b.*\bfilter\b|\bfilter\b.*\bmap\b|\bforeach\b.*\bmap\b/,
    tracks: ["js", "angular"],
    ar: "`filter` ترجّع مصفوفة جديدة بالعناصر اللي حققت الشرط فقط، و`map` ترجّع مصفوفة جديدة بنفس العدد بعد تحويل كل عنصر، أما `forEach` فتلف وتنفّذ أمرًا دون إرجاع مصفوفة.",
    en: "`filter` returns a new array of items matching a condition, `map` transforms each item into a new array of the same length, and `forEach` only runs side effects without returning an array.",
    example: "const passed = scores.filter(s => s >= 50);\nconst doubled = passed.map(s => s * 2);"
  },
  {
    pattern: /\breturn\b.*\bconsole\.log\b|\bconsole\.log\b.*\breturn\b|اطبع.*رجع|ريترن.*لوج/,
    tracks: ["js", "angular"],
    ar: "`console.log` بيعرض القيمة على شاشة الكونسول للعين فقط، أما `return` فبيرجّع القيمة فعليًا للكود اللي استدعى الدالة علشان يقدر يخزّنها أو يكمل عليها.",
    en: "`console.log` only prints text for humans to read; `return` hands the computed value back to the caller so other code can use it."
  },
  {
    pattern: /\bnull\b.*\bundefined\b|\bundefined\b.*\bnull\b/,
    tracks: ["js", "angular"],
    ar: "`undefined` معناها المتغير اتعرّف بس لسه ما اخدش قيمة (أو فهرس برّه المصفوفة)، أما `null` فقيمة فاضية إنت اللي حطيتها بقصد.",
    en: "`undefined` means a variable or property has not been assigned a value yet, whereas `null` is an intentional empty value set by your code."
  },
  {
    pattern: /\basync\b|\bawait\b|\bpromise\b/,
    tracks: ["js", "angular"],
    ar: "`Promise` يمثّل نتيجة عملية غير متزامنة (مثل جلب بيانات). داخل دالة `async` نستخدم `await` لانتظار النتيجة بشكل مقروء قبل السطر التالي.",
    en: "A `Promise` represents an asynchronous result. Inside an `async` function, `await` pauses that function cleanly until the promise resolves."
  },
  {
    pattern: /\barray\b|\bindex\b|\blength\b|مصفوف[ةه]|فهرس/,
    tracks: ["js", "csharp", "angular"],
    ar: "ترقيم المصفوفة بيبدأ من `0`: أول عنصر هو `[0]` وآخر عنصر هو `[length - 1]`. لذلك في الحلقات نكتب `i < arr.length` مش `<=`.",
    en: "Arrays are zero-indexed: the first item is at index `0` and the last item is at `length - 1`. Use `i < length` (not `<=`) in loops."
  },
  {
    pattern: /\bfunction\b|\breturn\b/,
    tracks: ["js", "csharp", "angular"],
    ar: "الدالة بتجمع خطوات قابلة لإعادة الاستخدام؛ استخدم `return` لإرجاع النتيجة للمستدعي (الطباعة لا تُرجع قيمة).",
    en: "A function groups reusable logic. Use `return` to send a computed value back to the caller (printing to the console does not return a value)."
  },
  {
    pattern: /\bconst\b|\blet\b|\bvariable\b|متغير/,
    tracks: ["js", "angular"],
    ar: "استخدم `const` للثوابت و`let` للمتغيرات التي تتغيّر قيمتها أثناء التشغيل.",
    en: "Use `const` when a variable binding should not be reassigned, and `let` when its value will change over time."
  },

  // SQL / Database
  {
    pattern: /\bgroup\s*by\b|\bcount\b|\bsum\b|\bavg\b|\baggregat|تجميع|عد\s*الصفوف/,
    tracks: ["database"],
    ar: "`GROUP BY` بيقسّم الصفوف لمجموعات حسب عمود معيّن (مثل القسم)، علشان دوال التجميع مثل `COUNT(*)` و`SUM` و`AVG` تحسب نتيجة مستقلة لكل مجموعة.",
    en: "`GROUP BY` collects rows with matching column values into groups so aggregate functions like `COUNT()`, `SUM()`, and `AVG()` compute one summary value per group.",
    example: "SELECT DepartmentID, COUNT(*) FROM Students GROUP BY DepartmentID;"
  },
  {
    pattern: /\border\s*by\b|\bdesc\b|\basc\b|\blimit\b|ترتيب.*تنازلي|ترتيب.*تصاعدي/,
    tracks: ["database"],
    ar: "`ORDER BY` بيرتّب النتائج (`ASC` تصاعدي وهو الافتراضي، و`DESC` تنازلي من الأكبر للأصغر)، و`LIMIT` يجي بعده لتحديد عدد الصفوف المعروضة.",
    en: "`ORDER BY` sorts output rows (`ASC` lowest-to-highest, `DESC` highest-to-lowest), and `LIMIT` comes after it to cap the row count.",
    example: "SELECT Name, Score FROM Students ORDER BY Score DESC LIMIT 5;"
  },
  {
    pattern: /\bnull\b|فارغ[ةه]|مفقود[ةه]/,
    tracks: ["database"],
    ar: "في SQL لا نقارن بـ `= NULL` لأن `NULL` معناها قيمة غير معروفة؛ استخدم دائمًا `IS NULL` أو `IS NOT NULL`.",
    en: "In SQL, `NULL` means a missing or unknown value. Test for it using `IS NULL` or `IS NOT NULL` rather than `= NULL`."
  },
  {
    pattern: /\bdistinct\b|تكرار|مكرر/,
    tracks: ["database"],
    ar: "`SELECT DISTINCT` يحذف القيم المكرّرة من نتيجة الاستعلام ويعرض كل قيمة فريدة مرة واحدة فقط.",
    en: "`SELECT DISTINCT` removes duplicate values from the result so each unique value appears only once."
  },
  {
    pattern: /\bprimary\s*key\b|\bpk\b|مفتاح اساسي/,
    tracks: ["database"],
    ar: "المفتاح الأساسي (`PRIMARY KEY`) يميّز كل صف في الجدول بشكل فريد ولا يقبل التكرار أو `NULL`.",
    en: "A `PRIMARY KEY` uniquely identifies every row in a table and cannot be duplicated or `NULL`."
  },
  {
    pattern: /\btransaction\b|\bcommit\b|\brollback\b|معامل[ةه]/,
    tracks: ["database"],
    ar: "المعاملة (`BEGIN ... COMMIT`) تضمن إن مجموعة تعديلات تتنفّذ كلها معًا أو تتلغي كلها معًا بـ `ROLLBACK` لو حصل خطأ في النص.",
    en: "A transaction (`BEGIN ... COMMIT`) ensures a group of changes either succeeds together or reverts completely with `ROLLBACK` on error."
  },

  // C#
  {
    pattern: /\bint\b.*\bdouble\b|\bdouble\b.*\bint\b|\bdecimal\b|كسر|عشري|قسم[ةه].*صحيح/,
    tracks: ["csharp"],
    ar: "`int` للأعداد الصحيحة فقط (وقسمة `5 / 2` بـ `int` تطلع `2` وتقطع الكسر)، أما `double` فللكسور العشرية، و`decimal` أدق للحسابات المالية والأسعار.",
    en: "`int` holds whole numbers (and `5 / 2` truncates to `2`), `double` handles floating-point decimals, and `decimal` provides high precision for money/prices.",
    example: "double avg = 5.0 / 2; // 2.5"
  },
  {
    pattern: /\bwriteline\b.*\bwrite\b|\bwrite\b.*\bwriteline\b/,
    tracks: ["csharp"],
    ar: "`Console.WriteLine` يطبع القيمة وينزل سطرًا جديدًا بعدها، أما `Console.Write` فيطبع ويترك المؤشر على نفس السطر.",
    en: "`Console.WriteLine` prints a value followed by a newline, whereas `Console.Write` keeps subsequent output on the same line."
  },
  {
    pattern: /\bstring\b.*\bchar\b|\bchar\b.*\bstring\b/,
    tracks: ["csharp"],
    ar: "في C#، `char` لحرف واحد فقط بين علامتي تنصيص مفردتين `'A'`، أما `string` فللنصوص الكاملة بين علامتي تنصيص مزدوجتين `\"Hello\"`.",
    en: "In C#, `char` stores a single character in single quotes `'A'`, while `string` stores text in double quotes `\"Hello\"`."
  },
  {
    pattern: /\btryparse\b|\bparse\b/,
    tracks: ["csharp"],
    ar: "`int.Parse` يرمي خطأ ويوقف البرنامج لو النص غير رقمي، أما `int.TryParse` فيرجّع `true/false` بأمان دون إيقاف البرنامج.",
    en: "`int.Parse` throws an exception on invalid input, whereas `int.TryParse` safely returns `true` or `false` without crashing."
  },
  {
    pattern: /\blist\b.*\barray\b|\barray\b.*\blist\b/,
    tracks: ["csharp"],
    ar: "المصفوفة (`T[]`) حجمها ثابت بعد إنشائها وتستخدم `.Length`، أما `List<T>` فمرنة تقدر تضيف وتحذف منها بـ `.Add()` وتستخدم `.Count`.",
    en: "An array (`T[]`) has a fixed size (`.Length`), while `List<T>` grows dynamically with `.Add()` and uses `.Count`."
  },
  {
    pattern: /\bvoid\b.*\breturn\b|\breturn\b.*\bvoid\b/,
    tracks: ["csharp"],
    ar: "الدالة `void` تنفّذ أوامر فقط ولا ترجّع قيمة؛ أما لو كتبت نوع إرجاع مثل `int` أو `string` فلازم ترجّع قيمة من نفس النوع بـ `return`.",
    en: "A `void` method performs an action without returning a value; methods with a return type like `int` or `string` must return a matching value with `return`."
  },

  // Angular
  {
    pattern: /\bsignal\b|\bcomputed\b|\beffect\b/,
    tracks: ["angular"],
    ar: "في Angular، `signal(0)` يحفظ حالة تفاعلية تقرأها بـ `count()` وتحدّثها بـ `set()`/`update()`، و`computed()` يحسب قيمة مشتقة تتحدّث تلقائيًا عند تغيّر الـ signals بداخلها.",
    en: "In Angular, a `signal` holds reactive state (read with `count()`, updated with `set()`/`update()`), and `computed()` derives reactive values automatically.",
    example: "const price = signal(50);\nconst doubled = computed(() => price() * 2);"
  },
  {
    pattern: /\bcomponent\b|\btemplate\b|\bbinding\b|\binterpolation\b|استيفاء|ربط.*قالب/,
    tracks: ["angular"],
    ar: "المكوّن في Angular يربط كلاس TypeScript بقالب HTML: `{{ prop }}` لعرض نص، `[prop]` لربط خاصية، و`(click)` لربط حدث.",
    en: "An Angular component pairs a TypeScript class with an HTML template. Use `{{ property }}` for text interpolation, `[prop]` for property binding, and `(event)` for event handling."
  },
  {
    pattern: /@for\b|\btrack\b/,
    tracks: ["angular"],
    ar: "في Angular الحديث نستخدم `@for (item of items; track item.id)`؛ عبارة `track` إجبارية لأنها تحدّد هوية كل عنصر لتحديث الجزء المتغيّر فقط.",
    en: "Angular's `@for (item of items; track item.id)` requires `track` so Angular can identify each item and update only what changed."
  },

  // OOP shared (JS / C# / Angular)
  {
    pattern: /\bclass\b.*\bobject\b|\bobject\b.*\bclass\b|\bconstructor\b/,
    tracks: ["js", "csharp", "angular"],
    ar: "الـ `class` (الصنف) هو القالب أو المخطّط اللي بيوصف الخصائص والدوال، والـ `object` (الكائن) هو النسخة الفعلية اللي بتنشئها منه.",
    en: "A `class` defines a blueprint of properties and methods; an `object` is a concrete instance created from that blueprint."
  },
  {
    pattern: /\bclass\b/,
    tracks: ["js", "csharp", "angular"],
    ar: "الـ `class` هو مخطّط لتعريف خصائص وسلوك الكائنات التي تنشئها منه.",
    en: "A `class` defines a blueprint of properties and methods; an `object` is a concrete instance created from that blueprint."
  }
];

export function teach(
  q: string,
  trackId: string,
  evidence: string,
  lang: "ar" | "en" = "ar",
  translate?: (track: string, text: string) => string,
  reexplain?: () => string
) {
  const s = norm(q.trim());
  const example = /مثال|example/.test(s);
  const diagnostic = /غلط|خطا|مش شغال|فين المشكل|ليه.*غلط|اعمل ايه|ايه المشكل|بيطلع غلط|error|wrong|تلميح|hint|bug|fix|fail|what.*wrong|why.*fail/.test(s);
  const track = /\bsql\b|\bjoin\b|جوين|ربط الجد|قواعد البيانات|قاعد[ةه] البيانات/.test(s)
    ? "database"
    : /\bhtml\b/.test(s)
      ? "html"
      : /\bcss\b/.test(s)
        ? "css"
        : /\b(js|javascript)\b|جافا ?سكري?بت/.test(s)
          ? "js"
          : /c#|سي شارب/.test(s)
            ? "csharp"
            : /angular|انجي?ولار/.test(s)
              ? "angular"
              : "";

  // If the learner explicitly asks to re-explain / simplify / show another way about their current attempt
  if (reexplain && isReexplainRequest(q) && !/\b(where|having|join|for|while|flex|grid|padding|margin|let|const|signal)\b/.test(s)) {
    return reexplain();
  }

  if (!diagnostic) {
    if (/(?:المفتاح الاجنبي|فورين كي|foreign key|\bfk\b)/.test(s) && /فين|مكان|احط|متعدد|many|students|اقسام|طلاب|where|put/.test(s)) {
      if (lang === "en") {
        return "In a one-to-many relationship, place the foreign key on the 'many' side. Each department has many students, so DepartmentID lives in Students." +
          (example || /join/.test(s) ? "\nSELECT Students.Name, Departments.DepartmentName FROM Students JOIN Departments ON Students.DepartmentID = Departments.DepartmentID;" : "");
      }
      return "في علاقة واحد لمتعدد ضع المفتاح الأجنبي في جهة المتعدد. القسم له طلاب كثيرون، لذلك نخزن DepartmentID في Students." +
        (example || /join|اربط/.test(s) ? "\nSELECT Students.Name, Departments.DepartmentName FROM Students JOIN Departments ON Students.DepartmentID = Departments.DepartmentID;" : "");
    }
    if (/where/.test(s) && /having/.test(s)) {
      if (lang === "en") {
        return "WHERE filters individual rows before grouping. HAVING filters grouped aggregates after GROUP BY." +
          (example ? "\nSELECT DepartmentID, COUNT(*) FROM Students WHERE Score >= 50 GROUP BY DepartmentID HAVING COUNT(*) >= 2;" : "");
      }
      return "WHERE يفلتر الصفوف قبل التجميع. HAVING يفلتر المجموعات بعد التجميع." +
        (example ? "\nSELECT DepartmentID, COUNT(*) FROM Students WHERE Score >= 50 GROUP BY DepartmentID HAVING COUNT(*) >= 2;" : "");
    }
    if (/(?:left|ليفت)/.test(s) && /(?:inner|انر|اينر)/.test(s) && /join|جوين/.test(s)) {
      if (lang === "en") {
        return "INNER JOIN returns only rows that match in both tables. LEFT JOIN keeps all rows from the left table and fills unmatched right columns with NULL." +
          (example ? "\nIf Sara has no matching department, LEFT JOIN still includes her with NULL for department columns." : "");
      }
      return "INNER JOIN يعرض الصفوف المتطابقة فقط. LEFT JOIN يحتفظ أيضًا بصفوف اليسار غير المتطابقة ويعرض NULL في أعمدة اليمين." +
        (example ? "\nلو سارة بلا قسم مطابق، تظهر مع LEFT JOIN ولا تظهر مع INNER JOIN." : "");
    }
    if (/\bjoin\b/.test(s) && /\bfor\b/.test(s)) {
      return lang === "en"
        ? "Do you mean SQL table JOIN or a for loop? Pick one topic so we can focus."
        : "تقصد ربط الجداول في SQL أم حلقة for؟ اختر موضوعًا واحدًا لنبدأ.";
    }
  }

  if (diagnostic || !s || /^(اشرح(لي| لي)?|وضح(لي| لي)?|مش فاهم|explain|help|why)$/.test(s)) {
    return reexplain && /^(مش فاهم|وضح(لي| لي)?|explain|why)$/.test(s) ? reexplain() : evidence;
  }

  if (/\bid\b|الايدي/.test(s) && /class|كلاس/.test(s)) {
    return lang === "en" ? (example ? labs["html-25-id"][5] : labs["html-25-id"][6]) : labs["html-25-id"][example ? 5 : 4];
  }

  const explainTopic = (id: string) => catalog.find(x => x.id === id)?.concept || (lang === "en" ? "Specify the concept or lesson you want explained." : "حدّد الدرس المطلوب.");

  if (/\bleft\b/.test(s) && /join/.test(s)) {
    if (/inner|الفرق|مقارن|vs|difference/.test(s)) {
      return lang === "en"
        ? "INNER JOIN returns matched rows only. LEFT JOIN keeps every row from the left table and fills unmatched right columns with NULL."
        : "INNER JOIN يعرض الصفوف المتطابقة فقط. LEFT JOIN يحتفظ بكل صفوف الجدول الأيسر ويضع NULL في أعمدة اليمين عند غياب التطابق.";
    }
    return example
      ? "SELECT Students.Name, Departments.DepartmentName FROM Students LEFT JOIN Departments ON Students.DepartmentID = Departments.DepartmentID;"
      : lang === "en"
        ? "LEFT JOIN returns every row from the left table plus matching rows from the right table (or NULL when no match exists)."
        : explainTopic("database-070-left-join");
  }

  for (const [name, id] of [["cross", "074-cross"], ["self", "073-self"], ["right", "071-right-full"], ["full", "071-right-full"]]) {
    if (s.includes(name) && s.includes("join")) {
      if (lang === "en") {
        const enJoins: Record<string, string> = {
          cross: "CROSS JOIN pairs every row of the first table with every row of the second table (Cartesian product).",
          self: "A SELF JOIN joins a table to itself using two table aliases to compare rows within the same table.",
          right: "RIGHT JOIN keeps all rows from the right table and fills unmatched left columns with NULL.",
          full: "FULL JOIN keeps all rows from both tables, filling unmatched columns on either side with NULL."
        };
        return enJoins[name];
      }
      return explainTopic("database-" + id + "-join");
    }
  }

  if (/\bjoin\b|جوين|ربط الجد/.test(s)) {
    if (example) return "SELECT Students.Name, Departments.DepartmentName FROM Students INNER JOIN Departments ON Students.DepartmentID = Departments.DepartmentID;";
    return lang === "en" ? labs["database-069-inner-join"][6] : labs["database-069-inner-join"][4];
  }

  if (/\bwhile\b/.test(s)) {
    if (/\bfor\b/.test(s)) {
      return lang === "en"
        ? "A for loop groups initialization, condition, and update in its header. A while loop checks only the condition in the header and updates inside the body. Both test before each pass."
        : "في for تقدر تجمع البداية والشرط والتحديث في رأس الحلقة. في while تكتب الشرط فقط في الرأس وتحدد التحديث داخل الجسم عند الحاجة. الاثنتان تفحصان الشرط قبل كل دورة.";
    }
    return lang === "en"
      ? "A while loop repeats its body as long as its condition evaluates to true, checking the condition before each iteration."
      : explainTopic("js-24-js-while-loop");
  }

  if (/\bfor\b|(?:^|\s)(?:ال)?(?:لوب|حلقه|حلقة)(?:$|[\s؟])/.test(s)) {
    const key = (track || trackId) === "csharp" ? "csharp-49-for-header" : "js-23-js-for-loop";
    return lang === "en" ? (example ? labs[key][5] : labs[key][6]) : labs[key][example ? 5 : 4];
  }

  // Track-scoped rich bilingual concept bank (both Arabic/Egyptian and English)
  const activeTrack = track || trackId;
  for (const entry of BILINGUAL_CONCEPTS) {
    if (entry.pattern.test(s) && (!entry.tracks || !activeTrack || entry.tracks.includes(activeTrack))) {
      // Avoid hijacking explicit single-word catalog lookups like "اشرح الدوال" in Arabic unless it's a contrast/Egyptian query or English
      const isSpecificContrast = entry.tracks && entry.pattern.source.includes(".*");
      if (lang === "en" || isSpecificContrast || !/^اشرح\s+(?:الدوال|object)\b/.test(s)) {
        const body = lang === "en" ? entry.en : entry.ar;
        return example && entry.example ? `${body}\n${entry.example}` : body;
      }
    }
  }

  const words = [...new Set(norm(s)
    .split(/[^\p{L}\d#+]+/u)
    .filter(
      (w) =>
        w.length > 1 &&
        ![
          "ايه", "ازاي", "ليه", "يعني", "اشرح", "عاوز", "عايز", "لي", "هو", "هي", "في", "مش", "فاهم", "الفرق", "بين", "عشان", "علشان", "بتعمل", "لازمتها", "امتي", "ممكن",
          "what", "is", "are", "the", "how", "does", "do", "difference", "between", "about", "explain", "mean", "why", "when", "can", "you"
        ].includes(w)
    ))];

  index ??= catalog.map(x => ({ x, title: tokenList(x.title + " " + (x.skill || "")), body: tokenList(x.concept) }));
  tracks ??= new Set(catalog.map(x => x.track));
  const trackWords = new Set(["sql", "html", "css", "js", "javascript", "c#", "angular", "انجولار", "انجيولار", "جافاسكربت", "جافاسكريبت", "جافا", "سكربت", "سكريبت", "سي", "شارب"]);
  const conceptWords = track ? words.filter(w => !trackWords.has(w)) : words;
  const terms = conceptWords.length ? conceptWords : words;
  const scope = track || (tracks.has(trackId) ? trackId : "");
  const ranked = index
    .filter(item => !scope || item.x.track === scope)
    .map(({ x, title, body }) => ({ x, n: terms.reduce((sum, w) => sum + (title.has(w) ? 3 : body.has(w) ? 1 : 0), 0) }))
    .sort((a, b) => b.n - a.n);

  const best = ranked[0];
  if (best?.n >= 3 && best.n === ranked[1]?.n) {
    if (lang === "en") {
      const t1 = translate ? translate(best.x.track, best.x.title) : best.x.title;
      const t2 = translate ? translate(ranked[1].x.track, ranked[1].x.title) : ranked[1].x.title;
      if (!HAS_ARABIC.test(t1) && !HAS_ARABIC.test(t2)) {
        return `Which lesson did you mean: ${t1} or ${t2}?`;
      }
      return `Multiple lessons matched your question. Focus on your current attempt: ${evidence}`;
    }
    return "تقصد أي درس؟ " + best.x.title + " أم " + ranked[1].x.title + "؟";
  }
  if (best?.n >= 3) {
    if (lang === "en") {
      const titleEn = translate ? translate(best.x.track, best.x.title) : best.x.title;
      const conceptEn = translate ? translate(best.x.track, best.x.concept) : best.x.concept;
      if (!HAS_ARABIC.test(conceptEn) && !HAS_ARABIC.test(titleEn)) {
        return `From lesson “${titleEn}”:\n${conceptEn}`;
      }
      return `Check this concept in your current attempt: ${evidence}`;
    }
    return "من درس «" + best.x.title + "»\n" + best.x.concept;
  }
  return lang === "en"
    ? `I could not match a specific concept for that question. Here is what your attempt shows: ${evidence}`
    : "مش متأكد من المقصود. اكتب اسم مفهوم مثل JOIN أو اضغط «اشرح بطريقة تانية» لفهم محاولتك بأسلوب مختلف.";
}
