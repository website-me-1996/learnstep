/**
 * curriculum/database/curiosity-copy.cjs
 *
 * Generates calm, curiosity-driven Arabic pedagogy (concept, whyUse, browserMechanics,
 * summary, step objectives/instructions/benefits/hints, and bugRepair prompts) tailored to
 * each database lesson topic without canned repetition or exaggeration.
 */

const PHASE_FRAMES = {
  "phase-0-foundations": {
    lead: "لماذا تعجز الملفات المتفرقة أمام سؤال بسيط عن مبيعات اليوم أو طالب منقول؟",
    why: "قبل كتابة أي جدول، نحتاج إلى معرفة المعلومة التي يعتمد عليها القرار الفعلي، وإلا تحولت البيانات إلى أرشيف يصعب الوثوق به.",
    mechanics: "يستقبل محرك قاعدة البيانات الطلب كنص محدد، يتحقق من وجود الحقول، ثم يعيد سطورًا منظمة يمكن مقارنتها بسهولة.",
    stepCue: "المطلوب هنا عزل قرار الملاحظة الأول عن بقية تفاصيل النظام."
  },
  "phase-1-data-thinking": {
    lead: "كيف يتحول رقم مبيعات عابر أو حقل فارغ إلى خطأ محاسبي عندما يُقرأ خارج سياقه؟",
    why: "الخلط بين القيمة الخام والقيمة المحسوبة، أو بين الصفر والبيان المفقود، يظهر ببطء في الفواتير والتقارير دون أن ينبهك المحرر.",
    mechanics: "يفرّق المحرك بصرامة بين النوع الرقمي والنصي وقيمة NULL، لذا أي التباس في تمثيل الحقيقة ينتقل مباشرة إلى الحسابات.",
    stepCue: "راجع هل القيمة تمثل حقيقة مسجلة أم حالة غياب أو هوية ثابتة."
  },
  "phase-2-system-analysis": {
    lead: "إذا طلب المستخدم زرًا واحدًا في الشاشة، فكم حدثًا وقاعدة عمل تختبئ خلف تلك الضغطة؟",
    why: "التسرع في رسم الجداول من شكل الواجهة يخلق علاقات وهمية تنهار بمجرد تغير صلاحية أو حدوث استثناء في الواقع.",
    mechanics: "يمثل التحليل خريطة تسبق SQL: نثبت فيها الكيانات والأحداث وقواعد التحقق داخل المحرر بصيغة واضحة قابلة للمراجعة.",
    stepCue: "اسأل نفسك: ما الحقيقة الواقعية التي ستتأثر لو تغيرت قاعدة العمل هنا؟"
  },
  "phase-3-database-design": {
    lead: "متى يصبح الرابط بين كيانين مجرد سهم على الورق، ومتى يفرض وجود جدول وسيط ببيانات مستقلة؟",
    why: "نقل قواعد الواقع إلى مفاتيح وقيود داخل المخطط يمنع الأخطاء من الدخول أصلًا بدل محاولة اكتشافها في نهاية الشهر.",
    mechanics: "تُترجم العلاقات والكيانات إلى مفاتيح أساسية وأجنبية وقيود فحص يفحصها المحرك عند كل إدخال أو تعديل.",
    stepCue: "راقب ما إذا كانت هذه الصفة تتبع الكيان نفسه أم تنتمي إلى حدث الربط بين كيانين."
  },
  "phase-4-sql-basics": {
    lead: "لماذا يعود الاستعلام أحيانًا بصفوف زائدة أو ناقصة رغم أن الصياغة لم تطلق أي خطأ؟",
    why: "لغة SQL تنفذ ما كُتب حرفيًا لا ما قصده المبرمج؛ سطر واحد في التصفية أو الترتيب يغير معنى التقرير بالكامل.",
    mechanics: "يقرأ PostgreSQL مصدر FROM ثم يطبّق شروط WHERE ويفحص NULL ويُشكّل الأعمدة في SELECT قبل الترتيب والتحديد.",
    stepCue: "لاحظ ترتيب قراءة الشروط؛ هل الاستثناء أو القيمة الفارغة محمية داخل الصياغة؟"
  },
  "phase-5-reporting": {
    lead: "كيف تغيّر قيمة فارغة واحدة أو تكرار في المجموع نتيجة متوسط يظنه المدير دقيقًا؟",
    why: "التقارير التجميعية تخفي تفاصيل الصفوف الفردية، فإذا لم نضبط نطاق العدّ والتجميع أصدرت المؤشرات صورة مضللة للعمل.",
    mechanics: "يُجمّع المحرك الصفوف حسب GROUP BY ثم يمرر المجموعات عبر دوال التجميع ويصفيها بـ HAVING بعد الحساب.",
    stepCue: "ميّز بين التصفية التي تقع قبل التجميع وتلك التي تفحص المجموع نفسه."
  },
  "phase-6-relations": {
    lead: "أين اختفى السجل غير المكتمل بعد الربط، ولماذا تضاعف المجموع بعد JOIN واحد؟",
    why: "فهم نوع الربط واتجاه العلاقة يحمي التقارير من إسقاط عملاء لم يسجلوا طلبات أو مضاعفة الفواتير بلا قصد.",
    mechanics: "يقارن المحرك مفاتيح الربط في ON سطرًا بسطر؛ إذا طابق السجل أكثر من صف تضاعفت السطور الناتجة.",
    stepCue: "تأكد من طرف الجدول الذي تريد الحفاظ على صفوفه ومن تفرد مفتاح المطابقة."
  },
  "phase-7-schema-data": {
    lead: "إذا تعطل كود الواجهة لحظة الحفظ، فما القيد داخل الجدول الذي يمنع بقاء بيانات نصف مكتملة؟",
    why: "ترك سلامة البيانات لاجتهاد التطبيق وحده يسمح بتسلل قيم متعارضة عند أي تعديل يدوي أو طلب متزامن.",
    mechanics: "يفحص المحرك القيود (PRIMARY KEY, UNIQUE, CHECK, FOREIGN KEY) قبل إتمام INSERT أو UPDATE أو DELETE.",
    stepCue: "تحقق أن القيد أو الشرط يحمي الحالات الحدية قبل تعديل أي صف."
  },
  "phase-8-advanced-sql": {
    lead: "كيف نجيب عن سؤال يعتمد على مقارنة صف بسابقه أو تتبع شجرة دون كتابة عشرات الحلقات في التطبيق؟",
    why: "الاستعلامات المركبة ودوال النوافذ وCTE تقسّم المسألة الذهنية إلى خطوات مسمّاة يسهل فحصها وتعديلها لاحقًا.",
    mechanics: "ينفذ المحرك الكتل المسمّاة أو النوافذ فوق قسم محدد من الصفوف مع إبقاء تفاصيل كل سطر مرئية.",
    stepCue: "تتبع ما الذي يتغير عند كل تقسيم أو ربط داخلي قبل قراءة النتيجة النهائية."
  },
  "phase-9-normalization": {
    lead: "لماذا يضطر المبرمج أحيانًا لتحديث عشرين صفًا فقط لأن عنوان مورد واحد تغير؟",
    why: "التكرار غير المبرر يفتح باب التناقض عند الإدراج والحذف والتحديث، بينما التطبيع المدروس يعيد كل معلومة لمكانها الطبيعي.",
    mechanics: "يعزل تقسيم الجداول الاعتماديات الجزئية والمتعدية، فتبقى كل حقيقة مخزنة في موضع مرجعي واحد مرتبط بمفتاح.",
    stepCue: "اسأل أي عمود يعتمد على المفتاح كاملًا وأيهما يصف عمودًا آخر غير مفتاحي."
  },
  "phase-10-transactions": {
    lead: "ماذا يحدث للمخزون عندما يضغط بائعان على إتمام الشراء لآخر قطعة في الثانية نفسها؟",
    why: "بدون تجميع التعديلات في معاملة وضبط مستوى العزل، قد يُباع الصنف نفسه مرتين أو يُخصم الرصيد دون تسجيل الفاتورة.",
    mechanics: "تُنفذ المعاملة كوحدة ذرية تلتزم عبر COMMIT أو تتراجع عبر ROLLBACK، وتنظم الأقفال التنافس على الصف نفسه.",
    stepCue: "راقب ما إذا كانت القراءة والتحقق والتحديث محمية داخل حدود المعاملة نفسها."
  },
  "phase-11-production": {
    lead: "لماذا يبطئ الاستعلام فجأة بعد امتلاء الجدول، وأين يكمن الخطر عندما ندمج نص المستخدم داخل SQL؟",
    why: "الجودة في الإنتاج تعني فهارس مقاسة بالاستعلامات الفعلية، ومدخلات محصنة بالمعاملات، وحدودًا واضحة بين الطبقات.",
    mechanics: "تختار خطة التنفيذ المسح التسلسلي أو الفهرس وفق الانتقائية، وتفصل المعاملات بنية الأمر عن بيانات المستخدم.",
    stepCue: "تحقق من تكلفة القراءة ومن عدم ترك قرار الأمان أو التحقق معلقًا في طبقة واحدة."
  },
  "phase-12-capstones": {
    lead: "كيف تتكامل قواعد الصلاحيات والدفعات والمرتجعات معًا في منتج واحد دون ثغرة صامتة؟",
    why: "المنتج الفعلي يجمع التحليل والقيود والمعاملات والتقارير؛ خطأ في مرحلة مبكرة يظهر هنا كعجز مالي أو سجل يتيم.",
    mechanics: "يتعاون المخطط والقيود والمعاملات والتقارير معًا، بحيث يثبت كل اختبار قبول صحة مسار عمل متكامل.",
    stepCue: "تأكد من ربط قرار هذه الخطوة بسيناريو التشغيل والاستثناء في المشروع."
  }
};

const TOPIC_HOOKS = [
  [/select|الأعمدة|مستعارة/i, "عندما يطلب التقرير اسم الصنف وسعره فقط، ماذا نكسب إذا تجنبنا جلب كل الأعمدة بـ *؟"],
  [/distinct|تكرار/i, "لماذا قد ترى الاسم نفسه يتكرر ثلاث مرات في النتيجة مع أنه سجل واحد في نظرك؟"],
  [/where|مقارنة|between|in\b|like|ilike/i, "كيف نفرّق بين مطابقة دقيقة لسعر أو نطاق زمني وبين بحث نصي مرن يتجاهل حالة الحروف؟"],
  [/and|or|not|أولويات/i, "لماذا تتغير النتيجة كليًا عند غياب قوسين حول OR داخل شرط مدمج مع AND؟"],
  [/null|coalesce|مفقودة/i, "لماذا تعطي مقارنة `price = NULL` نتيجة فارغة دائمًا حتى لو امتلأ الجدول بقيم مجهولة؟"],
  [/order by|limit|offset|pagination/i, "عندما تتنقل بين صفحات النتائج ويُضاف سجل جديد لحظتها، لماذا قد يقفز الصف بين صفحتين؟"],
  [/case\b/i, "كيف نحوّل قاعدة تسعير أو تصنيف حالة مباشرة داخل نتيجة الاستعلام دون تكرارها في الواجهة؟"],
  [/count|sum|avg|min|max|group by|having/i, "ما الفرق العملي بين `COUNT(*)` و`COUNT(column)` عندما يتضمن العمود قيمًا غير مسجلة؟"],
  [/inner join|left join|right|full join|self join|cross join|exists|anti join/i, "ماذا يخفي `INNER JOIN` من السجلات التي لم تبدأ حركتها بعد، ومتى ينقذها `LEFT JOIN` أو `EXISTS`؟"],
  [/create|primary key|unique|check|default|foreign key|on delete/i, "ما أخطر قيمة قد تدخل الجدول إن اكتفينا بالتحقق في شاشة المستخدم وتركنا العمود بلا قيد؟"],
  [/insert|update|delete|returning|soft delete|alter/i, "كيف نعرف السطر الذي تغير فعلًا لحظة التحديث أو الحذف دون استعلام ثانٍ منفصل؟"],
  [/with |cte|recursive|row_number|rank|dense_rank|lag|lead/i, "كيف نقارن مبيعات اليوم بالأمس أو نستخرج ترتيب الأصناف مع الاحتفاظ بتفاصيل كل صف؟"],
  [/1nf|2nf|3nf|اعتماديات|تطبيع|فك التطبيع/i, "هل تجميع قائمة هواتف في حقل نصي واحد يوفر الوقت الآن ليصعب البحث والفرز لاحقًا؟"],
  [/begin|commit|rollback|acid|savepoint|lost update|deadlock|العزل/i, "لو توقف السيرفر بعد خصم الكمية وقبل حفظ الفاتورة، ما الذي يضمن عودة الأرقام متوازنة؟"],
  [/index|b-tree|explain|injection|least privilege|audit|dto|مصفوفة/i, "كيف يقرأ المهندس تقرير `EXPLAIN` ليعرف إن كان الفهرس يعمل فعلًا أم يتجاهله المحرك؟"]
];

function findTopicHook(title, phaseFrame) {
  for (const [pattern, hook] of TOPIC_HOOKS) {
    if (pattern.test(title)) {
      return hook;
    }
  }
  return phaseFrame.lead;
}

function extractSqlClauses(code) {
  const found = [];
  const candidates = [
    "SELECT", "DISTINCT", "FROM", "WHERE", "GROUP BY", "HAVING", "ORDER BY",
    "LIMIT", "OFFSET", "INNER JOIN", "LEFT JOIN", "RIGHT JOIN", "FULL JOIN",
    "CREATE TABLE", "PRIMARY KEY", "FOREIGN KEY", "UNIQUE", "CHECK",
    "INSERT INTO", "UPDATE", "DELETE", "WITH", "OVER", "CREATE INDEX",
    "BEGIN", "COMMIT", "ROLLBACK", "CASE", "COALESCE", "EXPLAIN"
  ];
  const upper = String(code || "").toUpperCase();
  for (const c of candidates) {
    if (upper.includes(c) && !found.includes(c)) found.push(c);
  }
  return found.slice(0, 3);
}

function makeDatabaseCopy({ module, title, order, code, changes, project, analysis }) {
  const frame = PHASE_FRAMES[module.id] || PHASE_FRAMES["phase-0-foundations"];
  const topicHook = findTopicHook(title, frame);
  const clauses = extractSqlClauses(code);
  const isConceptualPhase = module.id === "phase-0-foundations" || module.id === "phase-1-data-thinking" || module.id === "phase-2-system-analysis";
  const clauseText = (!isConceptualPhase && clauses.length) ? `عبر ${clauses.join(" و")}` : "بتمثيل واضح ومنظم للبيانات";
  const firstChange = (changes && changes[0]) ? changes[0] : null;
  const targetDetail = firstChange && firstChange.to && !/^(decision|tested|accepted)_context$/.test(firstChange.to)
    ? ` (${firstChange.to})`
    : "";

  const summary = `في درس «${title}» نطبّق الحل عمليًا ${clauseText} داخل مثال ${project}.`;
  const concept = `${topicHook} في «${title}» نركّز على تحديد القاعدة المطلوبة ${clauseText}${targetDetail} ومراقبة أثرها المباشر على الصفوف الناتجة.`;
  const whyUse = `${frame.why} تطبيق «${title}» بدقة داخل ${project} يحفظ اتساق البيانات ويمنع أخطاء التقارير الصامتة.`;
  const browserMechanics = frame.mechanics + (analysis
    ? ` في مثال «${title}»، ندوّن قرار التحليل بوضوح بجانب الاستعلام لنربط القاعدة بالنتيجة.`
    : ` عند تشغيل مثال «${title}» (${clauses.join(" / ") || "SQL"}) ترى أثر التعديل مباشرة على الجدول الناتج.`);

  const breakdown = [
    `الهدف في «${title}»: ${topicHook}`,
    `الأدوات المستخدمة في المثال: ${clauses.length ? clauses.join(" + ") : "تحديد الكيانات وقواعد العمل"} داخل ${project}.`,
    `نقطة الفحص: ${frame.stepCue}`
  ];

  const steps = changes.map(function (change, stepIndex) {
    const stepNo = stepIndex + 1;
    const isFinalStep = stepIndex === changes.length - 1;
    const isGenericCtx = /^(lesson|decision|tested|accepted)_context$/.test(change.from || "");
    const objective = stepNo === 1
      ? `تطبيق الخطوة الأولى في «${title}»: ${change.title}.`
      : isFinalStep
        ? `إتمام الصياغة النهائية لـ «${title}» (${change.title}) والتأكد من النتيجة.`
        : `تطوير الاستعلام في «${title}» لتنفيذ «${change.title}».`;

    const instruction = isGenericCtx
      ? `في «${title}»، طبّق خطوة «${change.title}» بتحديث الموضع \`${change.from}\` في المحرر ثم اضغط تشغيل.`
      : analysis
        ? `حدّث \`${change.from}\` لتوثيق «${change.title}» داخل «${title}»، ثم شغّل للمقارنة.`
        : `استبدل \`${change.from}\` بصياغة «${change.title}» في «${title}»، ثم راقب الصفوف الناتجة.`;

    const benefit = isFinalStep
      ? `بهذا يكتمل تطبيق «${title}» عمليًا داخل ${project}.`
      : `توضح هذه الخطوة أثر «${change.title}» مباشرة على نتيجة «${title}».`;

    const tier1 = `في «${title}»، انظر إلى الموضع \`${change.from}\` وفكّر ما الصياغة المطلوبة لإنجاز «${change.title}».`;
    const tier2 = `${frame.stepCue} هل راجعت استبدال \`${change.from}\` بما يحقق «${change.title}»؟`;
    const tier3 = `قرّب صياغة «${change.title}» نحو: ${change.to}`;
    const tier4 = `الحل الدقيق لخطوة «${change.title}» هو: ${change.to}`;

    return {
      objective,
      instruction,
      benefit,
      hints: [tier1, tier2, tier3, tier4]
    };
  });

  const bugRepair = {
    question: `في «${title}»، ما الخطأ الصامت الذي يغيّر نتيجة الاستعلام دون أن يوقف التنفيذ؟`,
    explanation: `في «${title}»، راجع ربط الصياغة (${clauses.join("، ") || "قواعد البيانات"}) بالشرط المطلوب؛ ${frame.why}`
  };

  return {
    summary,
    concept,
    whyUse,
    browserMechanics,
    breakdown,
    steps,
    bugRepair
  };
}

module.exports = { makeDatabaseCopy };
