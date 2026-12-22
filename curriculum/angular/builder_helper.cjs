/**
 * curriculum/angular/builder_helper.cjs
 *
 * Helper to process, augment, and strictly validate Angular 22 curriculum lessons
 * into canonical schema v1.0.0 for StepLearn.
 */

const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const { validateLesson } = require("../../validate-curriculum-json.cjs");
const { ANGULAR_RULES } = require("./rules_catalog.cjs");

// Load baseline ANGULAR_COURSE_DATA from angular-course-data.js
const angularDataSrc = fs.readFileSync(path.join(__dirname, "..", "..", "angular-course-data.js"), "utf8");
const ctx = { window: {} };
vm.createContext(ctx);
vm.runInContext(angularDataSrc, ctx);

const RAW_COURSE = ctx.window.ANGULAR_COURSE_DATA;
const RAW_LESSONS = RAW_COURSE.lessons;
const STARTER_FILES = RAW_COURSE.starterFiles;
const MODULES = RAW_COURSE.modules;

/**
 * Returns deep authentic Arabic 'whyUse' explanation based on lesson phase and topic.
 */
function getWhyUseForLesson(lesson) {
  const phase = lesson.phase || lesson.module || "";
  const title = lesson.title || "هذا المفهوم";

  if (/typescript/i.test(phase) || /phase-1/i.test(phase)) {
    return `في درس «${title}»، تكمن الفائدة العملية لنظام الأنواع في اكتشاف عدم توافق البيانات داخل المحرر قبل تشغيل المتصفح، بدل أن يمر الخطأ صامتًا إلى حسابات التذاكر أو أسماء الأفلام.`;
  }
  if (/classic/i.test(phase) || /المرحلة الثانية/i.test(phase)) {
    return `معرفة «${title}» في البنية الكلاسيكية تساعدك على قراءة وصيانة تطبيقات Angular القائمة المبنية على NgModule والتوجيهات التقليدية وفهم سبب انتقال الإطار لاحقًا إلى البدائل الحديثة.`;
  }
  if (/modern|standalone|control flow/i.test(phase) || /المرحلة الثالثة/i.test(phase)) {
    return `في «${title}»، يزيل المكون المستقل وبُنى التحكم المدمجة الحاجة إلى وحدات وسيطة وتوجيهات هيكلية معقدة، مما يجعل قراءة القالب وتتبع أخطائه أوضح للمطور وللمترجم.`;
  }
  if (/signal/i.test(phase) || /المرحلة الرابعة/i.test(phase)) {
    return `عند تطبيق «${title}» عبر الإشارات Signals، يرتبط التحديث بالبيانات التي تغيرت فعلًا دون إعادة فحص الشجرة كلها، وهو ما يبقي تدفق الحالة سهل التتبع والتوقع.`;
  }
  if (/di|http|خدمات/i.test(phase) || /المرحلة الخامسة/i.test(phase)) {
    return `يتيح «${title}» عزل منطق الشبكة والحالة المشتركة داخل خدمات حقن واضحة، بحيث تتغير بيانات السينما في مكان واحد وتنعكس بأمان على كل مكون يحتاجها.`;
  }
  if (/routing|form|توجيه|نماذج/i.test(phase) || /المرحلة السادسة/i.test(phase)) {
    return `يساعدك «${title}» على ضبط التنقل وتحميل الصفحات عند الطلب وفحص مدخلات المستخدم بأنواع واضحة قبل وصول أي طلب غير مكتمل إلى الخادم.`;
  }
  return `تطبيق «${title}» ضمن مشروع حجز السينما يربط بين التنظيم النظيف للكود ووضوح الاختبار والصيانة عندما تتوسع شاشات التطبيق.`;
}

/**
 * Returns calm, accurate Arabic 'browserMechanics' explanation based on lesson phase and topic.
 */
function getBrowserMechanicsForLesson(lesson) {
  const phase = lesson.phase || lesson.module || "";
  const title = lesson.title || "الدرس";

  if (/typescript/i.test(phase) || /phase-1/i.test(phase)) {
    return `يفحص مترجم TypeScript الصياغة والأنواع أثناء التطوير ثم يزيل التعريفات الخاصة بالأنواع (Type Erasure) ويولّد JavaScript قياسيًا ينفذه المتصفح مباشرة بدون طبقة إضافية في وقت التشغيل (${title}).`;
  }
  if (/classic/i.test(phase) || /المرحلة الثانية/i.test(phase)) {
    return `يحوّل مترجم Angular القوالب الكلاسيكية والتوجيهات إلى تعليمات تحديث DOM، وتراقب Zone.js الأحداث غير المتزامنة لتشغيل فحص التغييرات في شجرة المكونات عند تطبيق «${title}».`;
  }
  if (/modern|standalone|control flow/i.test(phase) || /المرحلة الثالثة/i.test(phase)) {
    return `يحلل مترجم Angular كتل التحكم المدمجة مثل @if و @for مباشرة داخل القالب في «${title}» دون حاويات ng-template وسيطة، ويحدّث العقد المتغيرة في شجرة DOM بدقة.`;
  }
  if (/signal/i.test(phase) || /المرحلة الرابعة/i.test(phase)) {
    return `تنشئ Signals في «${title}» رسمًا لتبعيات القيم في الذاكرة؛ فعند تغير الإشارة المصدر يُخطر المترجم المواضع والقيم المشتقة المعتمدة عليها وحدها لتحديث DOM عند اللزوم.`;
  }
  if (/di|http|خدمات/i.test(phase) || /المرحلة الخامسة/i.test(phase)) {
    return `تستدعي دالة inject() المزود من شجرة الحقن وقت إنشاء السياق، بينما يرسل HttpClient عبر Fetch API طلبات غير متزامنة ويعيد استجابات منظمة يمكن ربطها بالإشارات في «${title}».`;
  }
  if (/routing|form|توجيه|نماذج/i.test(phase) || /المرحلة السادسة/i.test(phase)) {
    return `يراقب موجه Angular تغير العنوان عبر History API ويجلب المكون المطلوب عند الطلب، كما تتحقق ضوابط النماذج من الصلاحية لحظيًا قبل السماح بالإرسال في «${title}».`;
  }
  return `تجمع أدوات البناء مكونات السينما وتزيل الشيفرة غير المستعملة (Tree-shaking) وتضغط المخرجات في «${title}» ليصل المتصفح إلى ملفات واضحة وصغيرة الحجم.`;
}

/**
 * Returns authentic breakdown array for an Angular lesson.
 */
function getBreakdownForLesson(lesson) {
  if (lesson.flow) {
    const parts = lesson.flow.split(/⟶|->/).map(s => s.trim()).filter(Boolean);
    if (parts.length >= 3) {
      return parts.map((p, idx) => `المرحلة ${idx + 1}: ${p}`);
    }
  }
  return [
    "تعريف البنية والمحددات: إعداد المكون أو المتغير أو الواجهة البرمجية في ملفات المشروع.",
    "معالجة المنطق وتدفق البيانات: تنفيذ الأوامر وحقن التبعيات أو ربط الإشارات التفاعلية.",
    "تحديث شجرة DOM والعرض: إخراج النتيجة النهائية في قالب Angular وعكس التغييرات في المتصفح."
  ];
}

/**
 * Builds authentic bugRepair challenge for an Angular lesson with diversified correctOptionIndex (order % 4).
 */
function buildBugRepairForLesson(lesson, order) {
  const targetIdx = order % 4;
  const targetCode = lesson.expected || lesson.code || "export const value = true;";

  let brokenCode = targetCode.includes("'")
    ? targetCode.replace(/'([^']+)'/, "$1")
    : targetCode.includes('"')
      ? targetCode.replace(/"([^"]+)"/, "$1")
      : `// خطأ مقصود في ${lesson.title || "الدرس"}\n${targetCode.replace(/;$/, "")}`;
  let fixedCode = targetCode;
  let question = `ما هو الخطأ البرمجي في الكود ولماذا يرفض مترجم Angular و TypeScript تنفيذه؟`;
  let explanation = `في لغة TypeScript و Angular، يجب الالتزام الصارم بقواعد الأنواع وصياغة القوالب وتحديد النصوص بين علامات تنصيص لتفادي أخطاء وقت الترجمة.`;

  const options = [
    "عدم إحاطة القيمة النصية بعلامات تنصيص صريحة مما جعل المترجم يعتبرها معرّفاً غير معرّف.",
    "نسيان استيراد التوجيه أو الوحدة المطلوبة في مصفوفة imports الخاصة بالمكون المستقل.",
    "محاولة تعديل قيمة الإشارة التفاعلية Signal بإسناد مباشر علامة = بدلاً من استدعاء .set().",
    "عدم تحديد تعبير التتبع الإلزامي track داخل كتلة التحكم التكرارية الحديثة @for."
  ];

  // Rotate options so options[targetIdx] is the primary correct answer
  const defaultCorrect = 0;
  if (targetIdx !== defaultCorrect) {
    const temp = options[targetIdx];
    options[targetIdx] = options[defaultCorrect];
    options[defaultCorrect] = temp;
  }

  return {
    brokenCode,
    fixedCode,
    question,
    explanation,
    options,
    correctOptionIndex: targetIdx
  };
}

/**
 * Transforms a raw Angular lesson into a canonical schema v1.0.0 lesson object.
 */
/**
 * Strips canned template prefixes and broken guillemet fragments from Angular lesson copy.
 */
function cleanAngularCopy(text) {
  return String(text || "")
    .replace(/ما السؤال العملي الذي يدفعنا لاستخدام\s*«[^»]*»\s*داخل تطبيق السينما؟(?:\s*—\s*|\s*)/g, "")
    .replace(/كيف نمنع تمرير نص بالخطأ مكان السعر أو كتابة حالة حجز بإملاء مختلف قبل تشغيل المتصفح؟(?:\s*—\s*|\s*)/g, "")
    .replace(/»\s*داخل\s+[^؟.!]*؟?\s*/g, "")
    .trim();
}

// Progressive, low-cognitive-load concepts for foundational TypeScript lessons (ng-ts-01..ng-ts-05).
// Each starts with a concrete cinema-app problem, introduces one core idea in plain Arabic,
// then names the English term.
const FOUNDATION_TS_CONCEPTS = {
  "ng-ts-01": {
    summary: "نبدأ بمشكلة عملية في حجز التذاكر: تمرير نص '85' مكان رقم السعر 85 يعطي نتيجة خاطئة بصمت، وكيف يحمينا TypeScript بفحص الأنواع قبل التشغيل.",
    concept: "تخيّل أن دالة حساب الفاتورة استقبلت سعر التذكرة كنص '85' بدل رقم 85، فعند جمع رسوم الخدمة 15 ستحصل على '8515' بدل 100 دون أن يظهر خطأ في المتصفح. الحل هو فحص نوع كل قيمة أثناء الكتابة داخل المحرر قبل أن يصل الكود للمستخدم؛ هذه الفكرة تُسمى الأنواع الساكنة (Static Typing)، وهي السبب الرئيسي لبناء Angular فوق TypeScript."
  },
  "ng-ts-02": {
    summary: "نمنع خلط أسماء الأفلام مع أرقام التقييم داخل قائمة واحدة باستخدام المصفوفات المحددة النوع وTuple الثابت الترتيب.",
    concept: "لو خزّنت بيانات قاعة السينما في مصفوفة عادية قد ينتهي بك الحال بنصين ورقم بترتيب عشوائي، فيقرأ التطبيق اسم القاعة كسعة مقاعد. الفكرة الأساسية هنا هي تحديد نوع عناصر القائمة، وعندما نحتاج ترتيبًا ثابتًا (مثل اسم الصالة ثم عدد المقاعد) نستخدم ما يُسمى Tuple مثل [string, number]، ويمكننا حمايته من التعديل العشوائي بـ readonly."
  },
  "ng-ts-03": {
    summary: "نمنع الأخطاء الإملائية في أسماء خصائص كائن الفيلم (مثل titl بدل title) عبر عقد واضح يحدد الحقول وأنواعها.",
    concept: "عندما ترسل كائن فيلم بين شاشات تطبيق السينما، خطأ بسيط مثل كتابة titl بدل title يجعل العنوان يظهر فارغًا دون تنبيه واضح. الحل هو تعريف شكل الكائن مسبقًا في عقد واحد يحدد أسماء الحقول وأنواعها الإلزامية، وهذا العقد يُسمى Interface، وبعدها يمكن إضافة الحقول الاختيارية (?) أو الثابتة (readonly) عند الحاجة."
  },
  "ng-ts-04": {
    summary: "بدل السماح بكتابة أي نص عشوائي لفئة المقعد في تطبيق السينما، نحصر القيم في خيارات محددة ومعتمدة فقط.",
    concept: "إذا قبل حقل فئة المقعد أي نص حر مثل 'مميز جداً' أو 'vip ' بمسافة زائدة، تتعطل معادلة تسعير التذكرة فورًا. الفكرة الأساسية هي تقييد المتغير بقائمة صغيرة من القيم المسموحة فقط (مثل 'standard' أو 'vip' أو 'suite')؛ نعبّر عن ذلك باسم نوع مخصص (Type Alias) يضم خيارات متبادلة (Union Type)."
  },
  "ng-ts-05": {
    summary: "نضمن أن دالة حساب سعر التذكرة تستقبل أرقامًا فقط وتُرجع رقمًا دائمًا قبل استدعائها في أي مكوّن.",
    concept: "في JavaScript العادية، يمكنك تمرير نص لدالة حساب السعر أو نسيان كلمة return فتعود القيمة undefined وتظهر للمستخدم NaN. الحل هو التصريح بنوع كل مدخل ونوع الناتج المتوقع في توقيع الدالة نفسها؛ وهذا ما يُسمى الدالة المحددة الأنواع (Typed Function)."
  }
};

/**
 * Returns a concise Arabic structural summary of an Angular/TS target snippet without copying it verbatim.
 */
function summarizeAngularTarget(stepTarget) {
  const s = String(stepTarget || "").trim();
  const lineCount = s ? s.split(/\r?\n/).length : 1;
  if (/@for\b/.test(s)) return "حلقة @for ومعرّف track";
  if (/@if\b/.test(s)) return "شرط @if في القالب";
  if (/@defer\b/.test(s)) return "كتلة التحميل المؤجل @defer";
  if (/@switch\b/.test(s)) return "تفرّع @switch في القالب";
  if (/signal\(|computed\(|effect\(/.test(s)) return "دالة الإشارة التفاعلية (Signals)";
  if (/inject\(|HttpClient|provideHttpClient/.test(s)) return "دالة الحقن أو عميل الشبكة";
  if (/input\(|output\(|model\(/.test(s)) return "مدخلات ومخرجات المكون الحديثة";
  if (/FormGroup|FormControl|Validators/.test(s)) return "حقول وضوابط النموذج";
  if (/\{\{.*\}\}/.test(s)) return "ربط القيمة داخل القالب";
  if (/export\s+const\b/.test(s)) return "ثابت مُصدَّر بنوع صريح";
  if (/interface\b|type\b|enum\b/.test(s)) return "تعريف النوع في TypeScript";
  if (/routes|loadComponent|routerLink/i.test(s)) return "تعريف مسار التوجيه";
  return lineCount > 1 ? `بنية برمجية من ${lineCount} أسطر` : "بنية الصياغة الخاصة بالخطوة";
}

/**
 * Builds 4 genuinely progressive, non-repetitive pedagogical hints grounded in stepTarget.
 *  - Tier 1: Attention + prediction cue (no solution leak)
 *  - Tier 2: Real guiding question ending with '؟' (no pasted answer)
 *  - Tier 3: Structural pattern/syntax shape (never copies full stepTarget verbatim)
 *  - Tier 4: Exact solution reveal + brief explanation why + quick transfer question
 */
function buildProgressiveAngularHints(stepTarget, fileName, stepTitle, lessonTitle) {
  const s = String(stepTarget || "").trim();
  const contextLabel = `«${lessonTitle}»`;

  let tier1;
  let tier2;
  let tier3;
  let whyNote;
  let transferQ;

  const constMatch = s.match(/export\s+const\s+([a-zA-Z_$][\w$]*)\s*(?::\s*([^=]+))?=/);
  const ifaceMatch = s.match(/(?:export\s+)?(interface|type|enum)\s+([a-zA-Z_$][\w$]*)/);
  const signalMatch = s.match(/\b(signal|computed|effect)\s*(?:<[^>]*>)?\s*\(/);
  const fnMatch = s.match(/(?:export\s+)?function\s+([a-zA-Z_$][\w$]*)/);

  if (constMatch) {
    const varName = constMatch[1];
    const varType = constMatch[2] ? constMatch[2].trim() : "نوع مناسب";
    tier1 = `في ${fileName} (خطوة «${stepTitle}» بدرس ${contextLabel})، وجّه تركيزك لإضافة ثابت مُصدَّر جديد وتوقّع كيف ستستورده بقية ملفات السينما.`;
    tier2 = `في ${contextLabel}، ما الكلمتان المفتاحيتان لتصدير ثابت، وهل حدّدت النوع بعد اسم الثابت وقبل علامة المساواة داخل ${fileName}؟`;
    tier3 = `بنية الصياغة المطلوبة: ثابت مُصدَّر بالاسم \`${varName}\` مع نوع \`${varType}\` وقيمة مبدئية تنتهي بفاصلة منقوطة.`;
    whyNote = `التصدير بـ export يسمح للمكونات الأخرى باستيراد الثابت، وتحديد النوع يمنع إسناد قيمة مخالفة له.`;
    transferQ = `لو أردت لاحقًا حفظ سعر تذكرة رقمي كـ ثابت مُصدَّر، أي نوع ستكتب بدل ${varType}؟`;
  } else if (ifaceMatch) {
    const kind = ifaceMatch[1];
    const typeName = ifaceMatch[2];
    tier1 = `في ${fileName} ضمن ${contextLabel} («${stepTitle}»)، راقب الحقول التي يتوقعها التطبيق وتوقّع ماذا يحدث عند خطأ إملائي في أحدها.`;
    tier2 = `هل يعرّف ${kind} المسمّى ${typeName} في ${contextLabel} كل حقل مطلوب بنوعه الصحيح دون نسيان الفواصل بين الأسطر؟`;
    tier3 = `بنية الصياغة المطلوبة: \`${kind} ${typeName}\` يضم الحقول وأنواعها فقط دون قيم فعلية (خارج وقت التشغيل).`;
    whyNote = `تعريف ${kind} يوثق العقد بين ملفات المشروع ويتيح للمترجم اكتشاف الحقول الناقصة أثناء الكتابة.`;
    transferQ = `ماذا يحدث لو أضفت علامة ? بعد اسم أحد الحقول داخل ${typeName}؟`;
  } else if (signalMatch) {
    const fnName = signalMatch[1];
    tier1 = `في ${fileName} ضمن ${contextLabel} («${stepTitle}»)، راجع مصدر الحالة التفاعلية وتوقّع أي جزء من القالب سيتحدث تلقائيًا عند تغيّرها.`;
    tier2 = `في ${contextLabel}، عند استخدام ${fnName}() كيف تقرأ قيمتها داخل القالب، وهل مرّرت قيمة ابتدائية أو دالة اشتقاق سليمة؟`;
    tier3 = `بنية الصياغة المطلوبة: استدعاء \`${fnName}(...)\` بحالته الابتدائية أو دالته السهمية دون تعديل مباشر بـ =.`;
    whyNote = `تتبع Angular اعتماديات ${fnName}() بدقة فتحدّث العقدة المتأثرة فقط داخل DOM عند كل تغيّر.`;
    transferQ = `لماذا نستدعي الإشارة بأقواس () عند قراءة قيمتها داخل القالب في ${contextLabel}؟`;
  } else if (/@for\b/.test(s)) {
    tier1 = `في قالب ${fileName} ضمن ${contextLabel} («${stepTitle}»)، انتبه لقائمة العناصر وتوقّع كيف يميّز Angular كل عنصر عند إعادة الترتيب.`;
    tier2 = `في ${contextLabel}، هل أضفت تعبير track فريدًا بعد الفاصلة المنقوطة داخل @for، وهل أغلقت قوسي الكتلة { }؟`;
    tier3 = `بنية الصياغة المطلوبة: كتلة \`@for (item of list; track item.id) { ... }\` مع @empty عند الحاجة.`;
    whyNote = `يساعد track محرك Angular على إعادة استخدام عناصر DOM القائمة بدل حذفها وإعادة بنائها بالكامل.`;
    transferQ = `ما الخطر من استخدام فهرس الحلقة $index كـ track في قائمة تتغير عناصرها بالحذف؟`;
  } else if (/@if\b/.test(s)) {
    tier1 = `في قالب ${fileName} ضمن ${contextLabel} («${stepTitle}»)، حدّد الشرط الذي يتحكم في ظهور العنصر وتوقّع الشكل عندما يصبح الشرط false.`;
    tier2 = `في ${contextLabel}، هل الشرط داخل @if (...) يقرأ الخاصية أو الإشارة الصحيحة بأقواس () إن كانت Signal داخل ${fileName}؟`;
    tier3 = `بنية الصياغة المطلوبة: كتلة شرطية \`@if (condition) { ... }\` وبداخلها العنصر المطلوب إظهاره فقط عند تحقق الشرط.`;
    whyNote = `تضيف @if العقدة إلى شجرة DOM أو تزيلها فعليًا، على عكس إخفائها بالـ CSS فقط.`;
    transferQ = `متى تضيف فرع @else بجانب @if في ${contextLabel}؟`;
  } else if (/@defer\b/.test(s)) {
    tier1 = `في ${fileName} ضمن ${contextLabel} («${stepTitle}»)، راقب الجزء الثقيل وتوقّع ما الذي يراه المستخدم قبل اكتمال تحميله.`;
    tier2 = `في ${contextLabel}، هل وضعت المكون المستهدف داخل جسم @defer { ... } وأضفت شرط تفعيل أو @placeholder مناسبًا؟`;
    tier3 = `بنية الصياغة المطلوبة: كتلة \`@defer (on ...) { ... } @placeholder { ... }\` لفصل التحميل الأولي عن الثانوي.`;
    whyNote = `يقسّم @defer حزمة البناء تلقائيًا فيُحمّل الجزء المؤجل عند الطلب فقط لتسريع فتح الصفحة.`;
    transferQ = `ما الفرق بين @placeholder و@loading داخل كتلة @defer؟`;
  } else if (/@switch\b/.test(s)) {
    tier1 = `في ${fileName} ضمن ${contextLabel} («${stepTitle}»)، تتبّع الحالات الممكنة للقيمة وتوقّع أي فرع سيُعرض لكل حالة.`;
    tier2 = `في ${contextLabel}، هل كل حالة داخل @switch مكتوبة بـ @case مع تغطية الحالة الاحتياطية بـ @default؟`;
    tier3 = `بنية الصياغة المطلوبة: \`@switch (expr) { @case ('...') { ... } @default { ... } }\`.`;
    whyNote = `تنظم @switch التفرّعات المتعددة للقيمة الواحدة بوضوح أعلى من سلاسل @if / @else المتداخلة.`;
    transferQ = `ماذا يظهر في القالب لو لم تطابق القيمة أي @case ولم تكتب @default؟`;
  } else if (/inject\(|HttpClient|provideHttpClient/.test(s)) {
    tier1 = `في ${fileName} ضمن ${contextLabel} («${stepTitle}»)، انتبه لمكان طلب التبعية وتوقّع كيف يصل الكود إلى الخدمة دون new.`;
    tier2 = `في ${contextLabel}، هل استوردت الخدمة أو HttpClient من حزمتها الصحيحة قبل استخدامها داخل ${fileName}؟`;
    tier3 = `بنية الصياغة المطلوبة: حقن التبعية عبر \`inject(ServiceName)\` أو تسجيل دالة مزوّد عميل الشبكة مع خيار fetch ضمن providers.`;
    whyNote = `يفصل حقن التبعيات إنشاء الخدمات عن المكونات فيسهل اختبارها واستبدالها في تطبيق السينما.`;
    transferQ = `لماذا لا يُنصح باستدعاء inject() خارج سياق الإنشاء أو الحقل في الصنف؟`;
  } else if (/\b(input|output|model)\s*(?:\.required)?\s*(?:<[^>]*>)?\s*\(/.test(s)) {
    const ioName = (s.match(/\b(input|output|model)\b/) || ["", "input"])[1];
    tier1 = `في ${fileName} ضمن ${contextLabel} («${stepTitle}»)، راجع اتجاه تدفق البيانات بين الأب والابن وتوقّع أثر تغييرها.`;
    tier2 = `في ${contextLabel}، هل حددت نوع البيانات داخل ${ioName}<...>() بوضوح وهل استوردت ${ioName} من @angular/core؟`;
    tier3 = `بنية الصياغة المطلوبة: تعريف الحقل عبر واجهة الإشارات الحديثة \`${ioName}<Type>(...)\` بدل المزخرف الكلاسيكي.`;
    whyNote = `واجهات input/output/model تعطي تحققًا صارمًا للأنواع وتندمج مباشرة مع محرك Signals.`;
    transferQ = `متى تختار model() بدل الاكتفاء بـ input() داخل ${contextLabel}؟`;
  } else if (/FormGroup|FormControl|Validators/.test(s)) {
    tier1 = `في ${fileName} ضمن ${contextLabel} («${stepTitle}»)، راقب قواعد التحقق وتوقّع حالة النموذج عندما تكون القيمة فارغة أو غير صالحة.`;
    tier2 = `في ${contextLabel}، هل تتطابق أسماء الحقول بين تعريف النموذج في TypeScript وخصائص formControlName في القالب؟`;
    tier3 = `بنية الصياغة المطلوبة: \`new FormGroup({ field: new FormControl(..., validators) })\` مع أنواع واضحة للحقول.`;
    whyNote = `تجمع النماذج الارتكاسية حالة الحقول وقواعد التحقق في مكان واحد قابل للاختبار قبل الإرسال.`;
    transferQ = `ماذا يفيد خيار nonNullable عند إنشاء FormControl داخل ${contextLabel}؟`;
  } else if (/\{\{.*\}\}/.test(s)) {
    tier1 = `في قالب ${fileName} ضمن ${contextLabel} («${stepTitle}»)، راقب موضع النص المعروض وتوقّع القيمة التي ستظهر للمستخدم في المتصفح.`;
    tier2 = `في ${contextLabel}، هل الاسم المكتوب داخل {{ ... }} يطابق خاصية المكوّن حرفًا بحرف، وهل أضفت () إن كانت إشارة Signal؟`;
    tier3 = `بنية الصياغة المطلوبة: ربط نصي داخل القالب بقوسين مزدوجين \`{{ اسم_الخاصية }}\` دون علامات تنصيص حول الاسم.`;
    whyNote = `يقوم الربط النصي (Interpolation) بتقييم التعبير وعرض الناتج تلقائيًا كلما تغيرت القيمة.`;
    transferQ = `ماذا يحدث لو كتبت اسم الخاصية بين علامتي تنصيص مفردتين داخل {{ ... }}؟`;
  } else if (/routes|loadComponent|routerLink/i.test(s)) {
    tier1 = `في ${fileName} ضمن ${contextLabel} («${stepTitle}»)، تتبّع مسار الرابط وتوقّع أي مكوّن سيُحمَّل عند فتح العنوان.`;
    tier2 = `في ${contextLabel}، هل كتبت قيمة path بدون شرطة مائلة زائدة في البداية وربطتها بالمكوّن الصحيح داخل ${fileName}؟`;
    tier3 = `بنية الصياغة المطلوبة: كائن مسار يحتوي \`path\` و\`component\` أو \`loadComponent: () => import(...)\`.`;
    whyNote = `يتيح التحميل الكسول عبر loadComponent تقليل حجم الحزمة الأولى وتحميل كل شاشة عند زيارتها فقط.`;
    transferQ = `لماذا يفضّل استخدام routerLink بدل href العادي في التنقل الداخلي؟`;
  } else if (fnMatch) {
    const fnName = fnMatch[1];
    tier1 = `في ${fileName} ضمن ${contextLabel} («${stepTitle}»)، حدّد المدخلات والمخرجات المتوقعة وتوقّع الناتج عند تمرير قيمة اختبار.`;
    tier2 = `في ${contextLabel}، هل كتبت نوع كل معامل ونوع القيمة المُعادة بعد قوسي الدالة ${fnName}؟`;
    tier3 = `بنية الصياغة المطلوبة: \`function ${fnName}(param: Type): ReturnType { return ...; }\`.`;
    whyNote = `تحديد أنواع المعاملات والإرجاع يمنع تمرير قيمة خاطئة أو نسيان كلمة return داخل جسم الدالة.`;
    transferQ = `كيف ينبهك المترجم لو عدّلت قيمة الإرجاع داخل ${fnName} إلى نوع مختلف؟`;
  } else if (/describe\(|it\(|expect\(/.test(s)) {
    tier1 = `في ملف الاختبار ${fileName} ضمن ${contextLabel} («${stepTitle}»)، راجع النتيجة المتوقعة وتوقّع متى ينجح الاختبار ومتى يفشل.`;
    tier2 = `في ${contextLabel}، هل يقارن expect(...) الناتج الفعلي بالقيمة المرجعية المطابقة لسيناريو الخطوة؟`;
    tier3 = `بنية الصياغة المطلوبة: حالة اختبار \`it('...', () => { expect(...).toBe(...); })\` تتحقق من سلوك واحد محدد.`;
    whyNote = `الاختبارات المعزولة تكشف الانحدارات مبكرًا قبل وصول أي تعديل إلى المستخدم.`;
    transferQ = `لماذا يفضّل اختبار سلوك واحد واضح في كل كتلة it()؟`;
  } else {
    const headWord = (s.split(/\s+/)[0] || "الكود").replace(/[^\w@$<>:{}-]/g, "");
    tier1 = `في ${fileName} ضمن ${contextLabel} («${stepTitle}»)، حدّد موضع الإضافة أولًا وتوقّع أثرها على سلوك تطبيق السينما.`;
    tier2 = `في ${contextLabel} («${stepTitle}»)، هل طابقت الأسماء والأقواس وعلامات التنصيص مع البنية التي يتوقعها Angular داخل ${fileName}؟`;
    tier3 = `بنية الصياغة المطلوبة في ${fileName}: أضف مقطعًا متكاملًا يبدأ بـ \`${headWord || "الصياغة المطلوبة"}\` مع إغلاق كل الأقواس والفاصلة المنقوطة عند اللزوم.`;
    whyNote = `الالتزام ببنية Angular وTypeScript داخل ${fileName} يضمن فحصًا سليمًا وقت الترجمة دون أخطاء خفية.`;
    transferQ = `كيف تتأكد بعد تعديل ${fileName} أن بقية أجزاء ${contextLabel} لم تتأثر سلبًا؟`;
  }

  const tier4 = s
    ? `الحل الدقيق لملف ${fileName}: ${s}\nلماذا؟ ${whyNote}\nسؤال تثبيت سريع: ${transferQ}`
    : `نفّذ خطوة «${stepTitle}» في ${fileName} ضمن ${contextLabel}. ${whyNote}\nسؤال تثبيت سريع: ${transferQ}`;

  // Safeguard: Tier 1 must never equal solution code verbatim
  if (s && tier1.trim() === s) {
    tier1 = `في ${fileName} ضمن ${contextLabel} («${stepTitle}»)، راجع المطلوب وتوقّع أثره قبل كتابة الكود.`;
  }

  return [tier1, tier2, tier3, tier4];
}

function transformToCanonicalLesson(rawLesson, index) {
  const targetSolution = (rawLesson.expected || rawLesson.code || "").trim();
  const lessonTitle = rawLesson.title || "هذا الدرس";
  const foundation = FOUNDATION_TS_CONCEPTS[rawLesson.id];

  // Enhance all steps with canonical required fields and context-specific 4-tier progressive hints
  const steps = (rawLesson.steps || []).map((step, sIdx) => {
    const stepTarget = (step.expected || step.code || targetSolution || step.title || "").trim();
    const fileName = step.file || rawLesson.file || "المشروع";
    const shapeCue = summarizeAngularTarget(stepTarget);
    const stepTitle = step.title || `خطوة ${sIdx + 1}`;
    const [tier1, tier2, tier3, tier4] = buildProgressiveAngularHints(stepTarget, fileName, stepTitle, lessonTitle);

    // Balance quiz step option order across all lessons so no single index exceeds 45%
    let quizOptions = step.options;
    let quizCorrect = step.correct;
    if (step.id === "quiz" && Array.isArray(step.options) && step.options.length > 1 && typeof step.correct === "number") {
      const optionsCopy = [...step.options];
      const correctValue = optionsCopy[step.correct];
      optionsCopy.splice(step.correct, 1);
      const targetIdx = index % (optionsCopy.length + 1);
      optionsCopy.splice(targetIdx, 0, correctValue);
      quizOptions = optionsCopy;
      quizCorrect = targetIdx;
    }

    return {
      ...step,
      ...(quizOptions !== undefined ? { options: quizOptions } : {}),
      ...(quizCorrect !== undefined ? { correct: quizCorrect } : {}),
      id: step.id || `step-${sIdx + 1}`,
      title: stepTitle,
      type: step.type || "edit",
      objective: step.task || step.explanation || `تطبيق «${stepTitle}» وملاحظة أثره.`,
      instruction: step.task || step.explanation || `نفّذ المطلوب داخل ${fileName} وشغّل المعاينة للمقارنة.`,
      benefit: step.benefit || `أثر الخطوة: لاحظت عمليًا كيف يتعامل Angular مع ${shapeCue} في «${lessonTitle}».`,
      errorRules: [
        ANGULAR_RULES.unclosedBrace,
        ANGULAR_RULES.unclosedInterpolation,
        ANGULAR_RULES.forLoopMissingTrack
      ],
      hints: [tier1, tier2, tier3, tier4]
    };
  });

  const canonical = {
    ...rawLesson,
    id: rawLesson.id,
    legacyId: rawLesson.id,
    title: rawLesson.title,
    skill: rawLesson.phase || rawLesson.module || "Angular 22 Modern Engineering",
    order: index,
    summary: foundation ? foundation.summary : cleanAngularCopy(rawLesson.summary),
    concept: foundation ? foundation.concept : cleanAngularCopy(rawLesson.concept),
    whyUse: getWhyUseForLesson(rawLesson),
    browserMechanics: getBrowserMechanicsForLesson(rawLesson),
    documentationUrl: rawLesson.reference || "https://angular.dev",
    code: rawLesson.code || rawLesson.expected || "// Angular Code",
    breakdown: getBreakdownForLesson(rawLesson),
    steps: steps,
    bugRepair: buildBugRepairForLesson(rawLesson, index)
  };

  return canonical;
}

module.exports = {
  RAW_COURSE,
  RAW_LESSONS,
  STARTER_FILES,
  MODULES,
  transformToCanonicalLesson
};
