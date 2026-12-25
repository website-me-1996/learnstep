const fs = require("node:fs");
const path = require("node:path");

const dbmsChapter01Raw = JSON.parse(fs.readFileSync(path.join(__dirname, "dbms_chapter01_interactive_lessons.json"), "utf8"));
const dbmsCh02Ch03Raw = JSON.parse(fs.readFileSync(path.join(__dirname, "dbms_ch02_ch03_interactive_lessons.json"), "utf8"));

const dbmsChapters = [
  {
    id: "dbms-ch01-fundamentals",
    chapterNumber: 1,
    title: "الفصل الأول: أساسيات قواعد البيانات ومستخدموها",
    titleEn: "Chapter 1: Database and Database Users",
    description: "مدخل تفاعلي شامل إلى البيانات والمعلومات ونظام إدارة قواعد البيانات (DBMS)، مع تطبيق عملي على نظام الجامعة وخصائص القواعد وفريق العمل.",
    icon: "📘",
    rawLessons: dbmsChapter01Raw.lessons
  },
  {
    id: "dbms-ch02-concepts-architecture",
    chapterNumber: 2,
    title: "الفصل الثاني: مفاهيم ومعمارية أنظمة قواعد البيانات",
    titleEn: "Chapter 2: Database System Concepts & Architecture",
    description: "فهم تجريد البيانات ونماذج البيانات والسكيما ومعمارية الثلاث مستويات واستقلالية البيانات ومكونات محرك الـ DBMS ومعمارية العميل والخادم.",
    icon: "🏛️",
    rawLessons: dbmsCh02Ch03Raw.chapters[0].lessons
  },
  {
    id: "dbms-ch03-erd-modeling",
    chapterNumber: 3,
    title: "الفصل الثالث: نموذج الكيانات والعلاقات (ERD)",
    titleEn: "Chapter 3: Entity-Relationship Model (ERD)",
    description: "تأسيس عملي لنموذج الكيانات والعلاقات، تصنيف الصفات وأنواعها، ورموز الرسم القياسية والصفة المفتاحية والكيان الضعيف.",
    icon: "📐",
    rawLessons: dbmsCh02Ch03Raw.chapters[1].lessons
  }
];

const modules = [
  ...dbmsChapters.map(ch => ({
    id: ch.id,
    title: ch.title,
    titleEn: ch.titleEn,
    description: ch.description,
    icon: ch.icon,
    chapterNumber: ch.chapterNumber,
    isInteractiveChapter: true,
    lessons: ch.rawLessons.map(l => l.titleAr)
  })),
  {
    id: "phase-0-foundations",
    title: "المرحلة 0: البداية من الواقع والبيانات",
    description: "نبني صورة أولية للبيانات وقواعد البيانات ونجرب قراءة استعلام صغير قبل الدخول في التصميم.",
    icon: "🧭",
    lessons: [
      "ما البيانات التي نحتاج حفظها؟",
      "النظام والبرنامج وواجهة المستخدم وقاعدة البيانات",
      "لماذا لا تكفي الملفات العادية لكل نظام؟",
      "DBMS وSQL وPostgreSQL وSQLite",
      "الصف والعمود والقيمة والسجل",
      "قراءة جدول واقعي دون كتابة استعلام معقد",
      "أنواع البيانات وجودة البيانات",
      "أول SELECT قابل للملاحظة"
    ]
  },
  {
    id: "phase-1-data-thinking",
    title: "المرحلة 1: التفكير في البيانات قبل الجداول",
    description: "نلاحظ الهوية والتكرار والقيم المفقودة والبيانات الخام والمعلومات المحسوبة في أمثلة يومية.",
    icon: "🔎",
    lessons: [
      "البيانات الخام والمعلومة المحسوبة",
      "القيمة المفقودة ليست دائمًا صفرًا",
      "التكرار والتعارض في سجل واحد",
      "الهوية: كيف نعرف السجل نفسه؟",
      "المعرف الطبيعي والمُعرّف البديل",
      "اختيار نوع البيانات المناسب للمعلومة",
      "جودة البيانات من المدرسة والصيدلية والكاشير"
    ]
  },
  {
    id: "phase-2-system-analysis",
    title: "المرحلة 2: تحليل الأنظمة من الواقع",
    description: "نحوّل وصفًا واقعيًا إلى حقائق وأسئلة وقرارات يمكن أن تقود تصميم قاعدة بيانات قابلًا للاختبار.",
    icon: "🧩",
    lessons: [
      "ما النظام وما المشكلة التي يحاول حلها؟",
      "رسم حدود النظام وما يقع خارجه",
      "أصحاب المصلحة واحتياجاتهم المختلفة",
      "المستخدمون والأدوار والصلاحيات",
      "تحويل الوصف العام إلى أحداث يومية",
      "المدخلات والعمليات والمخرجات",
      "تتبع دورة حياة العملية",
      "اكتشاف الأشياء الحقيقية التي يتعامل معها النظام",
      "الشيء المهم مقابل الوصف أو القيمة",
      "المعلومات التي نسجلها عن كل شيء",
      "المعلومة الأصلية مقابل المعلومة المحسوبة",
      "استخراج قواعد العمل من الواقع",
      "قاعدة العمل والتحقق والصلاحية والإجراء",
      "الرابط المباشر والرابط غير المباشر",
      "منع العلاقات الوهمية بين عناصر الشاشة",
      "اكتشاف علاقة واحد إلى واحد",
      "اكتشاف علاقة واحد إلى متعدد",
      "اكتشاف علاقة متعدد إلى متعدد",
      "الاختيارية والإلزام في العلاقة",
      "الأحداث والمعاملات والحالات والتاريخ"
    ]
  },
  {
    id: "phase-3-database-design",
    title: "المرحلة 3: من التحليل إلى التصميم",
    description: "نحوّل الحقائق التي اكتشفناها إلى ERD ومفاتيح وقيود وقاموس بيانات ونراجع التصميم بالسيناريوهات.",
    icon: "🗺️",
    lessons: [
      "تحويل حقائق الواقع إلى ERD أولي",
      "الكيان والخاصية بعد اكتشافهما عمليًا",
      "اختيار خصائص الكيان دون تخزين زوائد",
      "حل متعدد إلى متعدد بكيان وسيط",
      "متى يصبح الكيان الوسيط سجلًا له بيانات؟",
      "الأحداث والمعاملات ككيانات تاريخية",
      "الحالة الحالية والتاريخ الكامل للسجل",
      "المفتاح الأساسي والمفتاح الأجنبي",
      "natural key وsurrogate key",
      "القيود المستخرجة من قواعد العمل",
      "تحويل ERD إلى مخطط جداول",
      "القاموس المبسط للبيانات",
      "مراجعة ERD بسيناريو طبيعي واستثناء",
      "تأثير تغير المتطلبات على التصميم"
    ]
  },
  {
    id: "phase-4-sql-basics",
    title: "المرحلة 4: SQL الأساسي ببيانات مفهومة",
    description: "نقرأ ونرشح ونرتب البيانات تدريجيًا، مع إبقاء كل استعلام مرتبطًا بسؤال منتج حقيقي.",
    icon: "⌨️",
    lessons: [
      "SELECT وتحديد الأعمدة",
      "الأسماء المستعارة لجعل النتيجة مفهومة",
      "DISTINCT ومنع تكرار العرض",
      "WHERE ومعاملات المقارنة",
      "AND وOR وNOT دون خلط الأولويات",
      "IN وBETWEEN لقوائم ومجالات واقعية",
      "LIKE وILIKE والبحث النصي",
      "NULL وIS NULL وIS NOT NULL",
      "ORDER BY وترتيب أكثر من عمود",
      "LIMIT وOFFSET وترقيم النتائج",
      "CASE لتحويل قاعدة العمل إلى نتيجة",
      "COALESCE وCAST ومعالجة القيم"
    ]
  },
  {
    id: "phase-5-reporting",
    title: "المرحلة 5: التجميع والتقارير",
    description: "نحوّل الصفوف إلى مؤشرات وتقارير يومية وشهرية دون فقدان معنى البيانات.",
    icon: "📊",
    lessons: [
      "COUNT وما الذي نعده فعلًا",
      "SUM وAVG مع القيم المفقودة",
      "MIN وMAX لاكتشاف الحدود",
      "GROUP BY من سجل إلى فئة",
      "HAVING بعد التجميع",
      "تقرير يومي وشهري بالتاريخ",
      "مؤشر عمل قابل للتفسير"
    ]
  },
  {
    id: "phase-6-relations",
    title: "المرحلة 6: العلاقات والاستعلامات متعددة الجداول",
    description: "نستخدم العلاقات التي اكتشفناها في التحليل، ونمنع التكرار الناتج عن الربط الخاطئ.",
    icon: "🔗",
    lessons: [
      "INNER JOIN والعلاقة التي يجب أن تطابق",
      "LEFT JOIN للحفاظ على الطرف غير المكتمل",
      "RIGHT وFULL JOIN ومتى نحتاجهما",
      "الربط عبر أكثر من جدول",
      "SELF JOIN والعلاقات داخل النوع نفسه",
      "CROSS JOIN ومخاطر الضرب الكارتيزي",
      "التكرار بعد JOIN وكيف نكتشف سببه",
      "EXISTS وanti join للعلاقات غير المباشرة"
    ]
  },
  {
    id: "phase-7-schema-data",
    title: "المرحلة 7: إنشاء وتعديل البيانات بأمان",
    description: "نبني الجداول والقيود وندير البيانات، مع التمييز بين مسؤولية التطبيق ومسؤولية قاعدة البيانات.",
    icon: "🛠️",
    lessons: [
      "CREATE SCHEMA وCREATE TABLE",
      "أنواع PostgreSQL وفرق SQLite المهم",
      "PRIMARY KEY وNOT NULL",
      "UNIQUE وCHECK",
      "DEFAULT والوقت الذي يضيفه الخادم",
      "FOREIGN KEY والتكامل المرجعي",
      "ON DELETE RESTRICT وCASCADE",
      "INSERT وseed data متسقة",
      "UPDATE الآمن وRETURNING",
      "DELETE وsoft delete وALTER TABLE"
    ]
  },
  {
    id: "phase-8-advanced-sql",
    title: "المرحلة 8: الاستعلامات المتقدمة",
    description: "نقسم الاستعلامات المعقدة إلى مراحل قابلة للفهم ونحلل الزمن والترتيب والهياكل الشجرية.",
    icon: "🧠",
    lessons: [
      "الاستعلام الفرعي scalar",
      "IN وNOT IN مع مشكلة NULL",
      "EXISTS وNOT EXISTS",
      "الاستعلام المترابط correlated",
      "WITH CTE لتسمية خطوة التحليل",
      "WITH RECURSIVE للهيكل الشجري",
      "ROW_NUMBER وRANK وDENSE_RANK",
      "LAG وLEAD والمجاميع الجارية"
    ]
  },
  {
    id: "phase-9-normalization",
    title: "المرحلة 9: التطبيع وجودة التصميم",
    description: "نرى كيف يصنع التصميم السيئ مشاكل التحديث والإدراج والحذف، ثم نحسن التصميم بقرارات مبررة.",
    icon: "🧱",
    lessons: [
      "الاعتماديات الوظيفية من مثال واقعي",
      "1NF والقيم الذرية",
      "2NF والاعتماد على المفتاح كاملًا",
      "3NF والاعتماديات المتعدية",
      "متى يكون فك التطبيع قرارًا محسوبًا؟"
    ]
  },
  {
    id: "phase-10-transactions",
    title: "المرحلة 10: المعاملات والتزامن",
    description: "نربط أكثر من تعديل بوحدة واحدة ونحل مشاكل البيع والدفع والمخزون والتزامن.",
    icon: "🔄",
    lessons: [
      "BEGIN وCOMMIT وROLLBACK",
      "ACID كسلوك يمكن ملاحظته",
      "SAVEPOINT وإصلاح جزء من العملية",
      "lost update وسباق آخر قطعة",
      "مستويات العزل والقفل وdeadlock"
    ]
  },
  {
    id: "phase-11-production",
    title: "المرحلة 11: الأداء والأمان وربط التطبيق",
    description: "نقيس الأداء ونحمي البيانات ونصل قاعدة البيانات بطبقات التطبيق دون خلط المسؤوليات.",
    icon: "🚀",
    lessons: [
      "الفهرس ومتى لا يستخدمه المحرك",
      "B-Tree وcomposite index والانتقائية",
      "EXPLAIN وEXPLAIN ANALYZE",
      "pagination وkeyset pagination",
      "SQL injection وparameterized queries",
      "الأدوار وleast privilege وحماية الأسرار",
      "audit logs وbackup وrestore والمigrations",
      "مسؤولية الواجهة والخادم وقاعدة البيانات",
      "DTO وvalidation وrepository بصورة مبسطة",
      "اختبار قاعدة البيانات ومعايير القبول",
      "تغيير المتطلبات ومصفوفة التتبع",
      "اختيار مشروع التخرج وخطة التسليم"
    ]
  },
  {
    id: "phase-12-capstones",
    title: "المرحلة 12: مشروعات منتجات حقيقية",
    description: "نطبق خيط التحليل والتصميم والتنفيذ والاختبار على الصيدلية والكاشير والمدرسة.",
    icon: "🏗️",
    lessons: [
      "مشروع الصيدلية: وصف المشكلة وحدود النظام",
      "مشروع الصيدلية: الدفعات والمخزون والمعاملات",
      "مشروع الصيدلية: التقارير والأمان والاختبارات",
      "مشروع POS: جلسة الكاشير والفاتورة والدفع",
      "مشروع POS: التزامن والمرتجعات وسجل المراجعة",
      "مشروع المدرسة: التسجيل والفصول والسنوات",
      "مشروع المدرسة: الحضور والدرجات والتاريخ",
      "مشروع المدرسة: التقرير النهائي ومعايير القبول والأمان والتكامل المتقدم"
    ]
  }
];

const docs = {
  foundation: "https://www.postgresql.org/docs/current/tutorial.html",
  select: "https://www.postgresql.org/docs/current/sql-select.html",
  ddl: "https://www.postgresql.org/docs/current/ddl.html",
  queries: "https://www.postgresql.org/docs/current/queries.html",
  performance: "https://www.postgresql.org/docs/current/performance-tips.html",
  security: "https://www.postgresql.org/docs/current/client-authentication.html"
};

function slugify(title) {
  return title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "lesson";
}

function sqlExample(title, index) {
  const t = title.toLowerCase();
  if (t.includes("select") || t.includes("الأعمدة")) return "SELECT product_name, unit_price FROM products;";
  if (t.includes("where") || t.includes("comparison")) return "SELECT id, product_name FROM products WHERE unit_price >= 100;";
  if (t.includes("join") || t.includes("العلاقة")) return "SELECT p.product_name, c.name FROM products p JOIN categories c ON c.id = p.category_id;";
  if (t.includes("group") || t.includes("count") || t.includes("sum") || t.includes("تقرير")) return "SELECT category_id, COUNT(*) AS item_count FROM products GROUP BY category_id;";
  if (t.includes("create") || t.includes("table") || t.includes("primary")) return "CREATE TABLE products (id bigint PRIMARY KEY, product_name text NOT NULL);";
  if (t.includes("insert") || t.includes("seed")) return "INSERT INTO products (id, product_name) VALUES (1, 'Notebook');";
  if (t.includes("update")) return "UPDATE products SET product_name = 'Notebook Pro' WHERE id = 1 RETURNING id, product_name;";
  if (t.includes("delete")) return "DELETE FROM products WHERE id = 1;";
  if (t.includes("transaction") || t.includes("begin") || t.includes("acid") || t.includes("concurr")) return "BEGIN;\nUPDATE stock SET quantity = quantity - 1 WHERE product_id = 1 AND quantity > 0;\nCOMMIT;";
  if (t.includes("index") || t.includes("explain") || t.includes("performance")) return "EXPLAIN (ANALYZE, BUFFERS) SELECT * FROM products WHERE product_name = 'Notebook';";
  if (t.includes("recursive") || t.includes("tree")) return "WITH RECURSIVE tree AS (SELECT id, parent_id, name FROM departments WHERE parent_id IS NULL) SELECT * FROM tree;";
  if (t.includes("window") || t.includes("row_number") || t.includes("lag") || t.includes("rank")) return "SELECT product_id, sold_at, ROW_NUMBER() OVER (PARTITION BY product_id ORDER BY sold_at) AS position FROM sales;";
  const domainQueries = [
    "SELECT sale_id, amount FROM daily_sales;",
    "SELECT student_id, phone FROM students;",
    "SELECT item_id, quantity FROM pharmacy_stock;"
  ];
  return domainQueries[index % domainQueries.length];
}

function phaseFor(module, title) {
  if (module.id === "phase-2-system-analysis") return "نسأل عن الواقع قبل اختيار الجداول: " + title;
  if (module.id === "phase-12-capstones") return "تسليم منتج حقيقي: " + title;
  return module.title + " — " + title;
}

function buildChanges(code, title, index) {
  if (code.includes("daily_sales")) {
    return [
      { from: "SELECT sale_id, amount", to: "SELECT sale_id, sale_date, amount", title: "أضف تاريخ البيع للتمييز" },
      { from: "FROM daily_sales;", to: "FROM daily_sales WHERE sale_date = CURRENT_DATE;", title: "اعزل مبيعات اليوم فقط" },
      { from: "CURRENT_DATE;", to: "CURRENT_DATE ORDER BY sale_id;", title: "رتّب السجلات للتحقق" }
    ];
  }
  if (code.includes("students")) {
    return [
      { from: "SELECT student_id, phone", to: "SELECT student_id, full_name, phone", title: "أضف اسم الطالب للوضوح" },
      { from: "FROM students;", to: "FROM students WHERE phone IS NOT NULL;", title: "استبعد الأرقام غير المسجلة" },
      { from: "IS NOT NULL;", to: "IS NOT NULL ORDER BY student_id;", title: "رتّب الطلاب بالمعرّف الثابت" }
    ];
  }
  if (code.includes("pharmacy_stock")) {
    return [
      { from: "SELECT item_id, quantity", to: "SELECT item_id, item_name, quantity", title: "أضف اسم الدواء للتعريف" },
      { from: "FROM pharmacy_stock;", to: "FROM pharmacy_stock WHERE quantity >= 0;", title: "تحقق من سلامة الكميات" },
      { from: "quantity >= 0;", to: "quantity >= 0 ORDER BY quantity;", title: "رتّب الأصناف حسب الرصيد" }
    ];
  }
  if (code.includes("products")) {
    return [
      { from: "products", to: "inventory_items", title: "اختَر مصدر البيانات الصحيح" },
      { from: "inventory_items", to: "products", title: "قارن الاسم بالمسؤولية" },
      { from: "products", to: "products", title: "راجع الاستعلام دون تغيير النتيجة" }
    ];
  }
  const firstLine = code.split("\n")[0];
  return [
    { from: firstLine, to: firstLine + "\n-- decision: identified", title: "حدّد السؤال قبل التنفيذ" },
    { from: "-- decision: identified", to: "-- decision: identified\n-- test: observed", title: "أضف ملاحظة اختبار" },
    { from: "-- test: observed", to: "-- test: observed\n-- acceptance: checked", title: "وثّق قرار القبول" }
  ];
}

const { makeDatabaseCopy } = require("./curiosity-copy.cjs");

function lessonFrom(module, title, order, globalOrder = order) {
  const code = sqlExample(title, order);
  const changes = buildChanges(code, title, order);
  const finalCode = changes.reduce((value, change) => value.replace(change.from, change.to), code);
  const skill = module.id.replace(/^phase-/, "");
  const analysis = module.id === "phase-2-system-analysis";
  const project = module.id === "phase-12-capstones" ? title.match(/الصيدلية|POS|المدرسة/)[0] : "الصيدلية والكاشير والمدرسة";
  const curiosity = makeDatabaseCopy({ module, title, order, code, changes, project, analysis });
  const repairOptions = [
    "اعتماد النتيجة دون سؤال يثبت قاعدة العمل أو نطاقها.",
    "تغيير لون محرر SQL سيصلح البيانات تلقائيًا.",
    "كل استعلام يحتاج JOIN حتى لو لم توجد علاقة في الواقع.",
    "إخفاء الخطأ من الواجهة يكفي لحماية قاعدة البيانات."
  ];
  const correctOptionIndex = order % repairOptions.length;
  const correctOption = repairOptions.shift();
  repairOptions.splice(correctOptionIndex, 0, correctOption);
  const parts = curiosity.breakdown;
  const steps = changes.map(function(change, stepIndex) {
    const before = stepIndex === 0 ? code : changes.slice(0, stepIndex).reduce((value, item) => value.replace(item.from, item.to), code);
    const after = before.replace(change.from, change.to);
    const copy = curiosity.steps[stepIndex];
    return {
      id: "step-" + (stepIndex + 1),
      title: change.title,
      objective: copy.objective,
      type: "edit",
      instruction: copy.instruction,
      benefit: copy.benefit,
      from: change.from,
      to: change.to,
      expectedLine: change.to,
      errorRules: [
        { pattern: "\\bUPDATE\\b(?![\\s\\S]*\\bWHERE\\b)", flags: "i", type: "logic", message: "تأكد من وجود شرط يحدد السجلات قبل تحديث بيانات مشتركة." },
        { pattern: "=\\s*NULL|!=\\s*NULL|<>\\s*NULL", flags: "i", type: "logic", message: "NULL يحتاج IS NULL أو IS NOT NULL، لا مقارنة مساواة عادية." }
      ],
      hints: copy.hints
    };
  });
  return {
    id: "database-" + String(order + 1).padStart(3, "0") + "-" + slugify(title),
    legacyId: "database:" + order,
    order: globalOrder,
    module: module.id,
    phase: phaseFor(module, title),
    title,
    skill,
    duration: analysis || module.id === "phase-12-capstones" ? "25 دقيقة" : "18 دقيقة",
    level: order < 15 ? "مبتدئ" : order < 60 ? "متوسط" : "متقدم",
    summary: curiosity.summary,
    concept: curiosity.concept,
    whyUse: curiosity.whyUse,
    browserMechanics: curiosity.browserMechanics,
    documentationUrl: module.id.includes("sql") || module.id.includes("reporting") || module.id.includes("relations") ? docs.select : module.id.includes("schema") ? docs.ddl : module.id.includes("production") ? docs.performance : docs.foundation,
    file: "query.sql",
    flow: "مشهد واقعي ⟶ سؤال اكتشاف ⟶ قرار صغير ⟶ تمثيل SQL ⟶ اختبار النتيجة",
    task: "تتبع السؤال المحرك لـ «" + title + "»، نفّذ التعديل الصغير، ثم قارن النتيجة بقاعدة العمل.",
    code,
    expected: finalCode,
    reference: docs.foundation,
    breakdown: parts,
    steps,
    bugRepair: {
      brokenCode: code + "\n-- خطأ محتمل: القرار لم يرتبط بقاعدة عمل واضحة",
      fixedCode: finalCode,
      question: curiosity.bugRepair.question,
      explanation: curiosity.bugRepair.explanation,
      options: repairOptions,
      correctOptionIndex
    },
    quiz: (() => {
      const quizOptions = ["القرار الموضح في خطوة الدرس", "إنشاء كل الجداول دفعة واحدة", "إضافة علاقة بلا سؤال", "تجاهل البيانات القديمة"];
      const quizCorrect = order % quizOptions.length;
      const correctAnswer = quizOptions.shift();
      quizOptions.splice(quizCorrect, 0, correctAnswer);
      return {
        question: "ما القرار الأصغر الذي يمكن اختباره الآن دون تخمين بقية النظام؟",
        options: quizOptions,
        correct: quizCorrect
      };
    })(),
    projectContext: project,
    prerequisites: order === 0 ? ["database:133"] : ["database:" + (order - 1)],
    learningOutcomes: ["يصف المشكلة قبل اختيار الجدول", "ينفذ تعديلًا قابلًا للتحقق", "يربط القرار بأثر في منتج حقيقي"],
    commonMisconceptions: ["ليس كل اسم في الوصف جدولًا", "شكل الشاشة لا يثبت وجود علاقة", "النتيجة الصحيحة تحتاج قاعدة عمل قابلة للشرح"],
    acceptanceCriteria: ["الكود النهائي قابل للقراءة", "كل خطوة تبني على الحالة السابقة", "يمكن شرح سبب القرار واختباره"]
  };
}

function stripMarkdownPlain(text) {
  return String(text || "")
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/\*([^*]+)\*/g, "$1")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/\|/g, " ")
    .replace(/[«»]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function rotateOptions(options, targetCorrectIndex) {
  const list = options.slice();
  const safeTarget = ((targetCorrectIndex % list.length) + list.length) % list.length;
  return { list, safeTarget };
}

function withRotatedCorrect(options, originalCorrectIndex, desiredCorrectIndex) {
  const list = options.slice();
  const safeOrig = Math.max(0, Math.min(list.length - 1, originalCorrectIndex));
  const safeDesired = desiredCorrectIndex % list.length;
  if (safeDesired !== safeOrig) {
    const tmp = list[safeDesired];
    list[safeDesired] = list[safeOrig];
    list[safeOrig] = tmp;
  }
  return { options: list, correct: safeDesired };
}

function buildDbmsWhyUse(chapter, rawLesson) {
  const map = {
    "dbms-ch01-l01": "فهم الفرق بين البيانات والمعلومات ووظائف نظام إدارة قواعد البيانات يضع أساسًا سليمًا قبل تصميم الجداول أو كتابة الاستعلامات في أي نظام واقعي.",
    "dbms-ch01-l02": "دراسة مثال الجامعة وكوارث نظام الملفات التقليدي توضّح لماذا تعتمد المنتجات الحديثة على مستودع مركزي ذاتي الوصف يمنع التكرار والتضارب.",
    "dbms-ch01-l03": "معرفة الاستقلالية والعروض المتعددة والتحكم في التزامن وأدوار الفريق تساعدك على بناء أنظمة متعددة المستخدمين آمنة وموثوقة.",
    "dbms-ch02-l04": "التمييز بين نماذج البيانات الثلاثة والسكيما يتيح لك التواصل بدقة مع أصحاب المصلحة والمطورين دون خلط التفاصيل التخزينية بالتصميم المفاهيمي.",
    "dbms-ch02-l05": "معمارية الثلاث مستويات واستقلالية البيانات تحمي تطبيقات المستخدمين من الانهيار عند تطوير هيكل القاعدة أو تغيير وسائط التخزين.",
    "dbms-ch02-l06": "فهم رحلة الاستعلام ومكونات محرك التنفيذ والأدوات الإدارية يمنحك رؤية واضحة لتشخيص البطء وحماية البيانات بالنسخ الاحتياطي.",
    "dbms-ch02-l07": "اختيار معمارية الطبقتين أو الثلاث طبقات يؤثر مباشرة على سهولة الصيانة وتكلفة أجهزة العملاء ومستوى الأمان في تطبيقات الويب والمؤسسات.",
    "dbms-ch03-l08": "إتقان الكيانات والصفات والعلاقات هو الخطوة الأولى لتحويل متطلبات الواقع إلى مخطط ERD واضح وقابل للتنفيذ كجداول.",
    "dbms-ch03-l09": "تصنيف الصفات بدقة بين بسيطة ومركّبة ومتعددة القيم ومخزّنة ومحسوبة يمنع أخطاء التصميم ويحفظ سلامة البيانات من البداية.",
    "dbms-ch03-l10": "معرفة رموز الرسم القياسية وتمييز الصفة المفتاحية والكيان الضعيف تجعل مخططات ERD لغة هندسية موحدة يفهمها كل أعضاء الفريق."
  };
  return map[rawLesson.id] || ("يساعدك هذا الدرس ضمن " + chapter.title + " على ربط المفاهيم النظرية بقرارات تصميم وتنفيذ عملية قابلة للاختبار.");
}

function dbmsLessonFrom(chapter, rawLesson, globalOrder) {
  const legacyNumber = 124 + globalOrder;
  const legacyId = "database:" + legacyNumber;
  const firstStep = rawLesson.steps[0];
  const openingSnippet = stripMarkdownPlain(firstStep ? firstStep.contentMarkdown : "").slice(0, 220);
  const conceptBase = stripMarkdownPlain(rawLesson.summaryAr);
  const concept = conceptBase + (openingSnippet ? " — " + openingSnippet : "");
  const whyUse = buildDbmsWhyUse(chapter, rawLesson);
  const browserMechanics = "يعرض الدرس كل خطوة تفاعلياً مع الجداول والمخططات البصرية، ويشترط الإجابة الصحيحة عن أسئلة التحقق وعرض التفسير العلمي لكل سؤال قبل فتح الخطوة التالية.";

  const steps = rawLesson.steps.map(rawStep => {
    const cleanTitle = rawStep.titleAr.replace(/^الخطوة\s*\d+\s*:\s*/, "").trim();
    const quizItems = Array.isArray(rawStep.quiz) ? rawStep.quiz : [];
    const primaryQuiz = quizItems[0];
    const secondaryQuiz = quizItems[1];
    const plainContent = stripMarkdownPlain(rawStep.contentMarkdown);
    const shortInstruction = plainContent.length > 220 ? plainContent.slice(0, 220) + "…" : plainContent;
    const rawQuestion = primaryQuiz ? stripMarkdownPlain(primaryQuiz.questionAr) : cleanTitle;
    const guidingQuestion = rawQuestion.endsWith("؟") ? rawQuestion : rawQuestion + "؟";

    const hints = [
      "في «" + rawStep.titleAr + "»، اربط الموقف الواقعي بالمصطلح الأساسي قبل اختيار الإجابة.",
      "فكّر في هذه النقطة من الدرس (" + rawStep.id + "): " + guidingQuestion,
      "تذكّر المفهوم المحوري في " + cleanTitle + ": " + (primaryQuiz ? stripMarkdownPlain(primaryQuiz.explanationAr) : shortInstruction),
      "الخلاصة الكاملة لـ " + rawStep.id + ": " + quizItems.map(q => stripMarkdownPlain(q.explanationAr)).join(" | ")
    ];

    return {
      id: rawStep.id,
      stepNumber: rawStep.stepNumber,
      title: rawStep.titleAr,
      objective: "إتقان " + cleanTitle,
      type: "quiz",
      instruction: shortInstruction || rawStep.titleAr,
      benefit: primaryQuiz ? stripMarkdownPlain(primaryQuiz.explanationAr) : cleanTitle,
      contentMarkdown: rawStep.contentMarkdown,
      visualDiagramMermaid: rawStep.visualDiagramMermaid === undefined ? null : rawStep.visualDiagramMermaid,
      quiz: quizItems.map(q => ({
        id: q.id,
        questionAr: q.questionAr,
        options: q.options.slice(),
        correctIndex: q.correctIndex,
        explanationAr: q.explanationAr
      })),
      errorRules: [],
      hints
    };
  });

  const lastStep = rawLesson.steps[rawLesson.steps.length - 1];
  const lastQuiz = (lastStep && Array.isArray(lastStep.quiz) && lastStep.quiz[lastStep.quiz.length - 1]) || firstStep.quiz[0];
  const rotatedRepair = withRotatedCorrect(lastQuiz.options, lastQuiz.correctIndex, globalOrder);

  const firstQuiz = firstStep.quiz[0];
  const rotatedLessonQuiz = withRotatedCorrect(firstQuiz.options, firstQuiz.correctIndex, globalOrder);

  const code = "-- " + rawLesson.id + "\nSELECT relation_name, no_of_columns FROM dbms_catalog;";
  const expected = code + "\n-- verified: " + rawLesson.steps.length + " interactive steps";

  return {
    id: rawLesson.id,
    legacyId,
    order: globalOrder,
    module: chapter.id,
    chapter: {
      id: chapter.id,
      number: chapter.chapterNumber,
      titleAr: chapter.title,
      titleEn: chapter.titleEn
    },
    phase: chapter.title + " — " + rawLesson.titleAr,
    title: rawLesson.titleAr,
    skill: chapter.id,
    duration: "25 دقيقة",
    level: "مبتدئ",
    summary: rawLesson.summaryAr,
    concept,
    whyUse,
    browserMechanics,
    documentationUrl: docs.foundation,
    file: "concepts.sql",
    flow: "موقف واقعي ⟶ شرح وجدول/رسم بصري ⟶ اختبار تفاعلي مع التفسير ⟶ الخطوة التالية",
    task: "اقرأ خطوات «" + rawLesson.titleAr + "» وأجب بشكل صحيح عن جميع أسئلة كل خطوة لفتح الخطوة التالية.",
    code,
    expected,
    reference: docs.foundation,
    breakdown: rawLesson.steps.map(s => s.titleAr),
    steps,
    bugRepair: {
      brokenCode: "-- فهم غير دقيق في " + rawLesson.id,
      fixedCode: "-- القاعدة الصحيحة: " + stripMarkdownPlain(lastQuiz.explanationAr),
      question: lastQuiz.questionAr,
      explanation: lastQuiz.explanationAr,
      options: rotatedRepair.options,
      correctOptionIndex: rotatedRepair.correct
    },
    quiz: {
      question: firstQuiz.questionAr,
      options: rotatedLessonQuiz.options,
      correct: rotatedLessonQuiz.correct
    },
    projectContext: "أنظمة قواعد البيانات التأسيسية (الجامعة، البنك، المتاجر)",
    prerequisites: globalOrder === 0 ? [] : ["database:" + (124 + globalOrder - 1)],
    learningOutcomes: ["يفهم المفهوم النظري عبر موقف واقعي", "يقرأ الجداول والمخططات البصرية للدرس", "يجتاز أسئلة التحقق ويدرك تفسير كل إجابة"],
    commonMisconceptions: ["حفظ المصطلح الإنجليزي قبل فهم المشكلة الواقعية", "الانتقال للخطوة التالية قبل التحقق من تفسير الإجابة"],
    acceptanceCriteria: ["إتمام جميع خطوات الدرس التفاعلية", "الإجابة الصحيحة عن كافة أسئلة الاختبار في كل خطوة"]
  };
}

function buildCurriculum() {
  const lessons = [];
  const chaptersSummary = [];

  dbmsChapters.forEach(function(chapter) {
    const ids = [];
    chapter.rawLessons.forEach(function(rawLesson) {
      const lesson = dbmsLessonFrom(chapter, rawLesson, lessons.length);
      lessons.push(lesson);
      ids.push(lesson.id);
    });
    chaptersSummary.push({
      id: chapter.id,
      chapterNumber: chapter.chapterNumber,
      title: chapter.title,
      titleEn: chapter.titleEn,
      description: chapter.description,
      icon: chapter.icon,
      lessonCount: ids.length,
      lessonIds: ids
    });
  });

  let existingIndex = 0;
  modules.forEach(function(module) {
    if (module.isInteractiveChapter) return;
    const ids = [];
    module.lessons.forEach(function(title) {
      const lesson = lessonFrom(module, title, existingIndex, lessons.length);
      lessons.push(lesson);
      ids.push(lesson.id);
      existingIndex += 1;
    });
    chaptersSummary.push({
      id: module.id,
      chapterNumber: null,
      title: module.title,
      description: module.description,
      icon: module.icon,
      lessonCount: ids.length,
      lessonIds: ids
    });
  });

  return {
    schemaVersion: "1.0.0",
    track: "database",
    title: "مسار قواعد البيانات والمنتجات الواقعية: من الصفر إلى التصميم والتنفيذ",
    description: "رحلة مترابطة تبدأ بأساسيات ومعمارية أنظمة قواعد البيانات ونموذج ERD، ثم تحليل الأنظمة وتصميم الجداول وكتابة SQL واختبارها، وتنتهي بمشروعات صيدلية وكاشير ومدرسة قابلة للمراجعة.",
    totalLessons: lessons.length,
    chapters: chaptersSummary,
    modules: Object.fromEntries(modules.map(function(module) {
      return [module.id, { id: module.id, title: module.title, description: module.description, icon: module.icon, badge: module.lessons.length + " درسًا", lessonCount: module.lessons.length }];
    })),
    lessons
  };
}

module.exports = { modules, dbmsChapters, buildCurriculum };
