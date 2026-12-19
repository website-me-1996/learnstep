// Concept retrieval & bilingual Q&A grounded in all 614 lessons. The host owns grading.
import { catalog } from "./intelligence-catalog";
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

const EN_CONCEPTS: readonly { pattern: RegExp; tracks?: readonly string[]; text: string }[] = [
  { pattern: /\bgroup\s*by\b|\bcount\b|\bsum\b|\bavg\b|\baggregat/, tracks: ["database"], text: "GROUP BY collects rows with matching column values into groups so aggregate functions like COUNT(), SUM(), and AVG() compute one summary value per group." },
  { pattern: /\border\s*by\b|\bdesc\b|\basc\b|\blimit\b/, tracks: ["database"], text: "ORDER BY sorts output rows (ASC for lowest-to-highest, DESC for highest-to-lowest), and LIMIT restricts how many rows are returned." },
  { pattern: /\bnull\b/, tracks: ["database"], text: "In SQL, NULL means a missing or unknown value. Test for it using IS NULL or IS NOT NULL rather than = NULL." },
  { pattern: /\bpadding\b|\bmargin\b|\bbox\b/, tracks: ["css", "html"], text: "In the CSS box model, padding is inner space between content and border, while margin is outer space separating the element from neighbors." },
  { pattern: /\bflex|\bjustify|\balign|\bgrid\b/, tracks: ["css", "html"], text: "Flexbox arranges items along a single main axis (justify-content) and cross axis (align-items), while CSS Grid arranges items across both rows and columns." },
  { pattern: /\bselector\b|\bspecificity\b/, tracks: ["css", "html"], text: "CSS selectors target elements (by tag, .class, or #id). When rules conflict, the more specific selector wins (ID > class > tag)." },
  { pattern: /\bclass\b/, tracks: ["html", "css"], text: "In HTML and CSS, a class attribute groups one or more elements so you can style them together using a .class selector (unlike id, which identifies one unique element)." },
  { pattern: /\barray\b|\bindex\b|\blength\b/, tracks: ["js", "csharp", "angular"], text: "Arrays are zero-indexed: the first item is at index 0 and the last item is at array.length - 1." },
  { pattern: /\bfunction\b|\breturn\b/, tracks: ["js", "csharp", "angular"], text: "A function groups reusable logic. Use return to send a computed value back to the caller (printing to the console does not return a value)." },
  { pattern: /\bconst\b|\blet\b|\bvariable\b/, tracks: ["js", "angular"], text: "Use const when a variable binding should not be reassigned, and let when its value will change over time." },
  { pattern: /\bcomponent\b|\btemplate\b|\bbinding\b|\binterpolation\b/, tracks: ["angular"], text: "An Angular component pairs a TypeScript class with an HTML template. Use {{ property }} for text interpolation, [prop] for property binding, and (event) for event handling." },
  { pattern: /\bsignal\b|\bcomputed\b/, tracks: ["angular"], text: "In Angular, a signal holds reactive state. Read its value with parentheses like count(), update it with set()/update(), and derive values with computed()." },
  { pattern: /\bclass\b|\bobject\b|\bconstructor\b/, tracks: ["js", "csharp", "angular"], text: "A class defines a blueprint of properties and methods; an object is a concrete instance created from that blueprint." }
];

export function teach(
  q: string,
  trackId: string,
  evidence: string,
  lang: "ar" | "en" = "ar",
  translate?: (track: string, text: string) => string
) {
  const s = norm(q.trim());
  const example = /مثال|example/.test(s);
  const diagnostic = /غلط|خطا|مش شغال|فين المشكل|error|wrong|تلميح|hint|bug|fix|fail/.test(s);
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

  if (diagnostic || !s || /^(اشرح(لي| لي)?|وضح|مش فاهم|explain|help|why)$/.test(s)) return evidence;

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

  if (lang === "en") {
    const activeTrack = track || trackId;
    for (const entry of EN_CONCEPTS) {
      if (entry.pattern.test(s) && (!entry.tracks || !activeTrack || entry.tracks.includes(activeTrack))) {
        return entry.text;
      }
    }
  }

  const words = [...new Set(norm(s)
    .split(/[^\p{L}\d#+]+/u)
    .filter(
      (w) =>
        w.length > 1 &&
        ![
          "ايه", "ازاي", "ليه", "يعني", "اشرح", "عاوز", "لي", "هو", "في", "مش", "فاهم", "الفرق", "بين",
          "what", "is", "the", "how", "does", "do", "difference", "between", "about", "explain", "mean"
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
    : "مش متأكد من المقصود. اكتب اسم مفهوم مثل JOIN أو افتح الدرس واضغط اشرح.";
}
