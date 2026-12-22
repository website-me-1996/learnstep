// Migrated from tutor-content.js into strict TypeScript.
// Grounded teaching material. The model chooses a useful angle and can phrase
// it in Arabic; the verified example is never invented by the model.
export interface TeachingFact {
  label: string;
  anchors: readonly string[];
  direct: string;
  analogy: string;
  trace: string;
  code: string;
  result: string;
  detail: string;
  next: string;
  english: string;
  exampleCaption?: string;
  resultLabel?: string;
}

export interface TeachingContext {
  track?: string;
  publicConcept?: string;
  concept?: string;
  task?: string;
  lessonFact?: string;
  explanation?: string;
  whyUse?: string;
  activity?: string;
}

export interface BenefitOption extends TeachingFact {
  modelLabel: string;
  summary: string;
  angle: number;
}

const fact = (
  label: string,
  anchors: readonly string[],
  direct: string,
  analogy: string,
  trace: string,
  code: string,
  result: string,
  detail: string,
  next: string,
  english: string
): TeachingFact => ({ label, anchors, direct, analogy, trace, code, result, detail, next, english });

const output = fact("القيمة والناتج", ["قيمة", "متغير", "طبع", "إخراج", "console"],
  "الاسم يحتفظ بقيمة يمكنك الرجوع إليها. عند الطباعة يقرأ البرنامج القيمة الموجودة عند ذلك الاسم؛ لا تحتاج إلى كتابة النص مرتين.",
  "تخيّل الاسم بطاقة على صندوق. عندما تطلب طباعة الصندوق بالاسم، تظهر القيمة التي بداخله. غيّر محتوى البطاقة المرتبط بها وستلاحظ الفرق في الناتج.",
  "اقرأ السطر الأول: اسم وقيمة. ثم اتبع الاسم إلى أمر الطباعة: القيمة التي يشير إليها هي التي تظهر في الناتج.",
  'const price = 25;\nconsole.log(price);', "٢٥",
  "الأمر console.log لا يغيّر قيمة المتغير؛ وظيفته هنا إظهارها. اسأل نفسك أين تحددت القيمة وأين استُخدمت.",
  "استبدل 25 بـ 30 وتوقّع الناتج قبل التشغيل.",
  "A variable binding names a value. Logging reads the value without changing it. Changing the initializer changes the logged value.");

const condition = fact("اتخاذ القرار", ["شرط", "مقارن", "صحيح", "خاطئ", "if"],
  "الشرط يحدد أي مسار ينفّذه البرنامج. عندما تصح المقارنة ينفّذ الأوامر داخل الفرع المناسب؛ وإلا يتجاوزه.",
  "تعامل مع الشرط كسؤال إجابته نعم أو لا. البرنامج لا يختار بالحدس؛ الإجابة هي التي تحدد الأمر الذي سينفّذه.",
  "تابع القيمة أولًا، ثم نتيجة المقارنة، ثم الفرع الذي ستدخله. هكذا تستطيع توقع المخرجات قبل قراءة بقية الكود.",
  'const age = 16;\nif (age >= 18) console.log("Adult");\nelse console.log("Child");', 'Child',
  "المقارنة نفسها لا تطبع شيئًا. إنها تعطي قيمة منطقية، والفرع الذي يُختار هو الذي يحتوي على أمر الطباعة.",
  "غيّر العمر إلى 18. توقّع أي فرع يعمل.",
  "A condition evaluates to true or false, choosing which branch runs. The example takes the else branch.");

const loop = fact("التكرار", ["تكرار", "دور", "تتبع", "عداد", "حلقة", "for", "while"],
  "الحلقة تتيح تنفيذ أمر واحد مرات متعددة بدل كتابته كل مرة. راقب القيمة التي تتغيّر والشرط الذي يحدد متى يتوقف التكرار.",
  "تخيّل أنك تفحص مجموعة خانات واحدة بعد الأخرى. في كل دورة تنتقل إلى الخانة التالية، وتتوقف عند حدود المجموعة.",
  "اتبع الترتيب: القيمة الحالية، اختبار الشرط، تنفيذ الأمر، ثم تحديث العداد. كرّر هذا التتبع حتى يصبح الشرط غير صحيح.",
  "for (let i = 0; i < 3; i++) {\n  console.log(i);\n}", "0\n1\n2",
  "العدد 3 في هذا المثال حدٌّ غير مشمول بسبب علامة أصغر من. أول قيمة يفحصها الشرط هي 0.",
  "غيّر الحد من 3 إلى 2، واكتب القيم التي ستظهر قبل التشغيل.",
  "A loop repeats while its condition is true. The example starts at zero, increments the counter, and stops before three.");

const collection = fact("المصفوفة والخانات", ["مصفوف", "خانة", "فهرس", "عنصر", "array"],
  "المصفوفة تجمع عدة قيم تحت اسم واحد. يمكنك الرجوع إلى خانة بعينها باستخدام فهرسها بدل إنشاء اسم منفصل لكل قيمة.",
  "تخيّل صفًّا من الصناديق المرقمة ابتداءً من صفر. اختر رقم الصندوق الذي تريد قراءة محتواه.",
  "ابدأ بحدود المصفوفة. ثم اتبع الفهرس إلى الخانة المشار إليها، واقرأ القيمة الموجودة هناك.",
  "const marks = [10, 20, 30];\nconsole.log(marks[1]);", "20",
  "الفهرس 1 يعني الخانة الثانية في هذا المثال، وليس القيمة 1. الخلط بين رقم الخانة ومحتواها يغيّر الناتج.",
  "توقّع قيمة marks[2] ثم جرّبها.",
  "Array indices start at zero in JavaScript and C#. Index one reads the second element, not the number one.");

const func = fact("الدالة والاستدعاء", ["دال", "استدع", "معامل", "إرجاع", "function"],
  "الدالة تجمع خطوات في جزء يمكنك استدعاؤه عند الحاجة. تعريف الدالة وحده لا ينفّذ جسمها؛ تتحدد القيم عند الاستدعاء.",
  "اعتبر الدالة وصفة صغيرة: تعطِيها مدخلًا، فتنفّذ الخطوات المكتوبة لإنتاج نتيجة بدل تكرارها في كل مكان.",
  "اتبع المسار من قيمة الاستدعاء إلى المعامل، ثم نفّذ جسم الدالة، وراقب القيمة التي تعود إلى موضع الاستدعاء.",
  "function double(n) { return n * 2; }\nconsole.log(double(4));", "8",
  "في المثال n هو اسم للمدخل. عند double(4) يأخذ n القيمة 4، ويعيد return نتيجة ضربها في اثنين.",
  "توقّع نتيجة double(6) دون تغيير تعريف الدالة.",
  "Defining a function does not execute its body. Calling it binds arguments to parameters, and return gives a value back.");

const objects = fact("الكائن وخصائصه", ["كائن", "خاصية", "خصائص", "قيمة", "object"],
  "الكائن يجمع بيانات تخص شيئًا واحدًا. تستطيع قراءة خاصية بعينها عن طريق اسمها بدل توزيع بيانات هذا الشيء على متغيرات مستقلة.",
  "تخيّل بطاقة تعريف فيها الاسم والعمر. البطاقة كلها كائن، وكل خانة فيها خاصية لها قيمة.",
  "حدّد الكائن أولًا، ثم اسم الخاصية التي تحتاجها. اقرأ قيمتها من الكائن بدل تخمينها من موضعها.",
  'const student = { name: "Ali", age: 20 };\nconsole.log(student.name);', "Ali",
  "student هو اسم الكائن، وname اسم خاصية داخله. استعمال النقطة يحدد الخاصية المطلوب الوصول إليها.",
  "توقّع ناتج student.age.",
  "An object stores named properties. Accessing a property reads its value; the example logs the name property.");

const asynchronous = fact("العمل غير المتزامن", ["انتظار", "وعد", "نتيج", "لاحق", "async", "await", "promise"],
  "بعض العمليات لا تعطي نتيجة فورًا. يمكنك تمثيل النتيجة المستقبلية بوعد، ثم متابعة الجزء الذي يعتمد عليها عندما تصبح جاهزة.",
  "تخيّل طلبًا في مطعم: تستلم رقم الطلب أولًا، ثم تستلم الطعام عندما يجهز. لا تتعامل مع الرقم نفسه على أنه الطعام.",
  "افصل بين بداية العملية ووقت حصولك على نتيجتها. عند await تتابع الدالة غير المتزامنة بعد اكتمال الوعد.",
  'async function show() {\n  const value = await Promise.resolve(7);\n  console.log(value);\n}\nshow();', "7",
  "await لا يجعل الوعد قيمة فورية لكل البرنامج؛ يوقف متابعة الدالة غير المتزامنة عند هذه النقطة إلى أن تتم تسوية الوعد.",
  "استبدل 7 بـ 9 وتوقّع ما تطبعه الدالة عند اكتمال الوعد.",
  "An async function can await a Promise; it resumes after settlement. This example awaits a fulfilled promise and logs seven.");

const dom = fact("التفاعل مع الصفحة", ["عنصر", "حدث", "زر", "صفحة", "نقر", "dom"],
  "يستطيع JavaScript ربط أمر بعنصر في الصفحة. هذا يسمح بتغيير جزء واحد من الواجهة عند حدوث فعل، بدل إعادة بناء الصفحة.",
  "فكّر في الزر كمفتاح للنور: الضغط لا يغيّر كل المكان، بل يشغّل الإجراء المرتبط بهذا المفتاح فقط.",
  "حدّد العنصر أولًا، ثم الأمر الذي يرتبط به، ثم العنصر أو القيمة التي تتغيّر عند التنفيذ.",
  '<button id="go">Go</button>\n<p id="msg"></p>\n<script>\ndocument.querySelector("#go").onclick = () => {\n  document.querySelector("#msg").textContent = "تم";\n};\n</script>', "عند الضغط يظهر النص «تم» في الفقرة.",
  "اختيار الزر مختلف عن اختيار العنصر المستهدف بالتغيير. ربط الحدث يحدد متى يحدث التغيير، وتعيين textContent يحدد ماذا يتغير.",
  "غيّر النص «تم» فقط إلى «مرحبًا»، ثم اضغط الزر.",
  "Event handling selects an element and registers an action; updating another element changes the page when the event occurs.");

const html = fact("بنية الصفحة", ["عنصر", "وسم", "صفحة", "بنية", "عنوان", "html"],
  "وسم HTML يحدد دور الجزء داخل الصفحة. المتصفح يبني من الوسوم عناصر مرتبة؛ ويمكنك بعد ذلك تنسيق كل عنصر أو التحكم فيه.",
  "الوسوم تشبه علامات تنظيم ورقة: عنوان، فقرة، وقائمة. هذه المعاني تساعد المتصفح والقارئ على معرفة وظيفة المحتوى.",
  "انظر إلى بداية الوسم ومحتواه ونهايته. هذا يمثل عنصرًا واضحًا في البنية التي يعرضها المتصفح.",
  "<h2>منتجات</h2>\n<p>ثلاثة منتجات متاحة.</p>", "عنوان يليه نص عادي.",
  "العنوان والفقرة عنصران مستقلان. تغيير النص الداخلي يغيّر المحتوى؛ وتغيير نوع الوسم يغيّر دلالته في المستند.",
  "غيّر محتوى الفقرة واترك وسم العنوان كما هو.",
  "HTML elements give content semantic structure. An h2 is a heading and p a paragraph; their types differ from their text content.");

const form = fact("حقول النموذج", ["حقل", "إدخال", "نموذج", "تسمية", "input"],
  "حقل الإدخال يعطي المستخدم مكانًا لإدخال قيمة. اربط الحقل بتسمية واضحة حتى يعرف البيانات المنتظرة منه.",
  "فكّر في النموذج كورقة فيها خانة مكتوب فوقها الغرض منها؛ التسمية تشرح، والخانة تستقبل القيمة.",
  "اتبع التسمية إلى الحقل الذي يرتبط بها، ثم لاحظ أين يكتب المستخدم القيمة.",
  '<label for="city">المدينة</label>\n<input id="city" type="text">', "تسمية المدينة وحقل نصي مرتبط بها.",
  "القيمة في for تطابق id للحقل. هذا يجعل العلاقة بين التسمية والحقل واضحة للمتصفح وأدوات الوصول.",
  "جرّب تغيير نص التسمية وحده إلى «الاسم» مع إبقاء علاقة for وid.",
  "A label's for attribute matches the input's id, associating a description with the input.");

const css = fact("تنسيق العنصر", ["تنسيق", "عنصر", "خاصية", "محد", "css", "لون"],
  "تحدد قاعدة CSS العناصر التي ستتأثر، ثم الخاصية والقيمة التي ستطبّق عليها. بذلك تغيّر شكل الصفحة من دون تغيير محتواها.",
  "تخيّل قائمة تعليمات للمصمم: اختر العنصر، ثم قل له ما الشكل المطلوب. المحتوى نفسه يبقى كما هو.",
  "ابدأ بالمحدّد، وابحث عن العنصر المطابق. اقرأ الخاصية ثم القيمة، وتوقّع أثرها في شكله.",
  ".card { color: #2563eb; }", "نص العنصر ذي الفئة card يصبح أزرق.",
  "اسم الفئة يحدد الهدف، وcolor يحدد ما نغيّره. بقية العناصر لا تتأثر بهذه القاعدة لمجرد وجودها بجانبه.",
  "استبدل اللون بـ #137333 ولا تغيّر المحدّد.",
  "A CSS selector matches elements, and a declaration applies a property and value. The color property sets text color.");

const spacing = fact("المسافات حول العنصر", ["مساف", "داخل", "خارج", "حد", "padding", "margin"],
  "المسافات جزء من شكل الصندوق الذي يحتوي على العنصر. المسافة الداخلية تبعد المحتوى عن الحافة، والخارجية تفصل الصندوق عن جيرانه.",
  "تخيّل صورة داخل إطار: الفراغ بين الصورة وحافة الإطار هو المسافة الداخلية. الفراغ بين إطارين هو المسافة الخارجية.",
  "حدّد المحتوى ثم حدّ الصندوق. راقب أي فراغ يتغيّر عند تغيير padding وأي فراغ يتغيّر عند تغيير margin.",
  ".card {\n  padding: 12px;\n  margin: 8px;\n}", "فراغ داخلي 12px وخارجي 8px.",
  "زيادة padding توسّع المساحة حول المحتوى داخل الصندوق، بينما margin يضيف فراغًا حول الصندوق من الخارج.",
  "غيّر padding إلى 20px وحده. توقّع موضع الفراغ الجديد.",
  "Padding is inside the border around content. Margin is outside the border and separates boxes.");

const flex = fact("ترتيب العناصر", ["ترتيب", "حاوي", "صف", "مساف", "flex", "grid"],
  "تتحكم الحاوية في طريقة وضع العناصر التي بداخلها. بدلاً من تحديد إحداثيات كل عنصر، تضبط قواعد ترتيبها ومسافاتها معًا.",
  "اعتبر الحاوية رفًّا واحدًا عليه كروت. قواعد الرف تحدد اتجاه وضع الكروت والمسافة بين الواحدة والتالية.",
  "تتبّع الحاوية ثم أبناءها المباشرين. غيّر خاصية ترتيب واحدة، ولاحظ أثرها في العناصر التابعة لها.",
  ".row {\n  display: flex;\n  gap: 12px;\n}", "الأبناء المباشرون ينتظمون على المحور الرئيسي مع فجوة 12px بينهم.",
  "في المثال يفعّل display نظام Flexbox، بينما gap يضيف المسافة بين العناصر. لا يلزم تكرار الهامش على كل عنصر.",
  "غيّر gap إلى 24px وشاهد المسافة وحدها.",
  "A flex container lays out its direct children along a main axis. Gap specifies spacing between items.");

const grid = fact("شبكة الصفوف والأعمدة", ["شبك", "صف", "عمود", "حاوي", "grid"],
  "الشبكة تتيح تقسيم الحاوية إلى أعمدة وصفوف. تنظم العناصر في هذا التخطيط بدل ضبط موقع كل واحد يدويًا.",
  "تخيّل رفًا مقسمًا إلى خانات على شكل شبكة. تحدد عدد الأعمدة أولًا، ثم توضع العناصر في الخانات.",
  "حدّد الحاوية، ثم اقرأ حجم الأعمدة التي أنشأتها. لاحظ أين توضع العناصر بعد امتلاء الصف الأول.",
  ".gallery {\n  display: grid;\n  grid-template-columns: 1fr 1fr;\n  gap: 8px;\n}", "عمودان متساويان يفصل بينهما فراغ 8px.",
  "وحدة fr تقسم المساحة المتاحة بين مسارات الشبكة. هنا كل عمود يأخذ حصة متساوية من المساحة بعد الفجوة.",
  "غيّر الأعمدة إلى 1fr 2fr وقارن عرض العمودين.",
  "CSS Grid lays out tracks in two dimensions. Two 1fr columns split available track space equally, with a gap.");

const sql = fact("استخراج بيانات", ["جدول", "صف", "عمود", "استعلام", "select"],
  "الاستعلام يحدد البيانات التي تريد رؤيتها من الجدول. لا تحتاج تغيير البيانات الأصلية حتى تختار أعمدة محددة للعرض.",
  "تخيّل جدولًا كبيرًا على ورقة؛ حدّد الأعمدة المهمة وانظر إليها فقط. بقية الأعمدة ما زالت موجودة في الجدول الأصلي.",
  "ابدأ بالجدول الذي يحدده FROM، ثم اختر الأعمدة المطلوبة في SELECT. فرّق بين البيانات الأصلية وشكل النتيجة.",
  "SELECT Name FROM Students;", "إذا كان الطلاب Ali وMariam، يظهر عمود Name بقيمتي Ali وMariam.",
  "SELECT يحدد الأعمدة المعروضة، وFROM يحدد مصدر الصفوف. لا يغيّر هذا الاستعلام صفوف Students.",
  "تخيّل أن الجدول يحتوي أيضًا على Age. توقّع شكل النتيجة لو اخترنا Name وAge.",
  "A SELECT query projects columns from rows of a source table without changing the source data.");

const join = fact("العلاقة بين الجداول", ["مطابق", "ربط", "جدول", "علاق", "join"],
  "الربط يجمع صفين عندما يتحقق شرط المطابقة. تستطيع إظهار اسم القسم مع الطالب دون تكرار اسم القسم في جدول كل الطلاب.",
  "تخيّل معك بطاقتي بيانات. تحمل بطاقة الطالب رقم القسم، وتبحث عن البطاقة التي تحمل رقم القسم نفسه.",
  "ابدأ بصف من Students، وابحث عن الصفوف التي تحمل DepartmentID المطابق في Departments، ثم اختر الأعمدة التي تريد عرضها.",
  "SELECT Name, DepartmentName\nFROM Students\nJOIN Departments\nON Students.DepartmentID = Departments.DepartmentID;", "لو كان Ali في القسم 2، والقسم 2 اسمه IT، يظهر Ali | IT.",
  "شرط ON هو دليل المطابقة. في INNER JOIN، الصف الذي لا يجد مطابقًا لا يظهر. وإذا وجد أكثر من مطابق تظهر المطابقات المختلفة.",
  "أضف في خيالك طالبًا برقم قسم 9 غير موجود. هل يظهر مع INNER JOIN؟",
  "An inner join combines matching rows using ON; unmatched rows are excluded and multiple matches make multiple result rows.");

const where = fact("فلترة الصفوف", ["شرط", "صف", "فلتر", "تصف", "where"],
  "تستبعد WHERE الصفوف التي لا تحقق شرط الاستعلام. فكر في كل صف كتجربة مستقلة: هل يحقق الشرط أم لا؟",
  "تخيّل أنك تفرز بطاقات الطلاب: ضع جانبًا كل بطاقة لا تحقق الشرط، واعرض ما بقي فقط.",
  "اقرأ قيمة العمود في الصف، اختبر الشرط، ثم قرر هل يمر الصف إلى النتيجة. بعد ذلك اختر الأعمدة التي ستراها.",
  "SELECT Name FROM Students\nWHERE Age >= 18;", "طالب عمره 17 يُستبعد، وطالب عمره 18 يظهر.",
  "الشرط هنا يشمل الرقم 18 بسبب علامة أكبر من أو يساوي. اختيار عمود Name للعرض لا يلغي إمكانية الفلترة بعمود Age.",
  "توقّع النتيجة لطالب عمره 18 إذا أصبحت المقارنة Age > 18.",
  "WHERE filters rows by a predicate. SELECT can display a different column from those used by the predicate.");

const group = fact("تجميع الصفوف", ["تجميع", "مجموع", "عدد", "مجموعة", "group", "count"],
  "التجميع يحوّل مجموعة من الصفوف المشتركة في قيمة إلى ملخص واحد لكل مجموعة، مثل عدد الطلاب في كل قسم.",
  "تخيّل سلالًا بأسماء الأقسام؛ ضع كل طالب في سلة قسمه ثم عدّ البطاقات في كل سلة.",
  "تتبّع قيمة DepartmentID في كل صف، اجمع الصفوف المتساوية فيها، ثم احسب COUNT لكل مجموعة.",
  "SELECT DepartmentID, COUNT(*)\nFROM Students\nGROUP BY DepartmentID;", "إذا كان هناك طالبان في القسم 1 وطالب في القسم 2: 1 | 2، ثم 2 | 1 (دون ضمان ترتيب).",
  "GROUP BY يحدد مفتاح تقسيم البيانات، وCOUNT(*) يعدّ صفوف كل مجموعة. النتيجة ليست صفًا لكل طالب؛ بل لكل قسم ظهر في البيانات.",
  "أضف طالبًا للقسم 2 على الورق، وتوقّع أي عدد يتغير.",
  "GROUP BY creates groups sharing a key. COUNT(*) counts rows per group, with no guaranteed ordering unless ordered.");

const sorting = fact("ترتيب نتائج الاستعلام", ["ترتيب", "صف", "تصاعد", "تنازل", "order"],
  "يمكنك ترتيب الصفوف المعروضة حسب قيمة عمود. ترتيب النتيجة لا يعني أنك غيّرت البيانات الأصلية داخل الجدول.",
  "تخيّل بطاقات درجات؛ أعد تنظيم عرض البطاقات حسب الدرجة من الأكبر للأصغر دون تغيير أي درجة.",
  "اختر العمود الذي يحدد الترتيب، ثم الاتجاه المطلوب. قارن أول صف بآخر صف بعد تنفيذ الاستعلام.",
  "SELECT Name, Age FROM Students\nORDER BY Age DESC;", "من الأعمار 16 و20، يظهر صاحب العمر 20 أولًا.",
  "DESC يعني الترتيب التنازلي، وASC التصاعدي. عندما تتساوى القيم قد تحتاج عمودًا ثانيًا لتحديد ترتيبها.",
  "استبدل DESC بـ ASC وتوقّع أول صف.",
  "ORDER BY sorts result rows, not stored table rows. DESC sorts high to low; ties require another ordering key to be deterministic.");

const angular = fact("ربط القالب بالبيانات", ["قالب", "ربط", "مكو", "قيمة", "angular", "interpolation"],
  "يفصل المكوّن البيانات عن طريقة عرضها. يستطيع القالب قراءة قيمة من المكوّن ليعرضها للمستخدم بدل تكرار النص في أكثر من مكان.",
  "تخيّل لوحة تعرض رقمًا محفوظًا في سجل. عندما تتغير القيمة في المكوّن يستطيع Angular تحديث الجزء المرتبط بها في القالب.",
  "حدّد الخاصية في المكوّن، ثم اتبع اسمها إلى موضع الربط في القالب. هذا الموضع يحدد أين تظهر القيمة.",
  "// In the component\nname = 'Ali';\n// In the template\n<p>{{ name }}</p>", "يعرض القالب Ali عند ارتباطه بهذا المكوّن.",
  "الأقواس المزدوجة تُستخدم لعرض قيمة تعبير في القالب؛ ليست جزءًا من النص الذي يراه المستخدم.",
  "غيّر قيمة name إلى Mariam وتوقّع ما يظهر في الفقرة.",
  "Angular interpolation reads a component expression into the template; the binding delimiters do not appear as visible text.");

const events = fact("ربط الحدث في Angular", ["حدث", "نقر", "زر", "استدع", "click"],
  "ربط الحدث يجعل Angular يستدعي أمرًا عند تفاعل المستخدم. يمكنك تعديل بيانات المكوّن من الدالة المرتبطة بالزر.",
  "الزر كجرس مرتبط بتعليمة في المكوّن. عندما يضغطه المستخدم تُنفّذ التعليمة المرتبطة به.",
  "تابع المسار من ضغطة الزر إلى الدالة، ثم إلى الخاصية التي تتغير، وأخيرًا إلى الجزء الذي يعرضها.",
  "// Template\n<button (click)=\"count = count + 1\">{{ count }}</button>\n// Component property\ncount = 0;", "يبدأ الزر بعرض 0، ثم يزداد الرقم عند الضغط.",
  "(click) يحدد الحدث الذي ننتظره. أما {{ count }} فتعرض القيمة، ولا تزيدها بمفردها.",
  "توقّع الرقم بعد ضغط الزر مرتين.",
  "An Angular event binding runs an expression when the event fires; interpolation displays the current component value.");

const signals = fact("الإشارات والقيم المشتقة", ["إشار", "قيمة", "تغير", "تحديث", "signal", "computed"],
  "الإشارة تحتفظ بقيمة يمكن أن يتابعها Angular. عندما تتغير تستطيع القيم المشتقة من الإشارة إعادة الحساب بناءً على التغيير.",
  "تخيّل رقمًا محفوظًا ولوحة تحسب ضعفه؛ بدّل الرقم فتتغير القراءة المعتمدة عليه دون كتابة القيمتين يدويًا.",
  "اتبع القيمة من signal إلى computed. ثم غيّر الإشارة واقرأ القيمة المشتقة الجديدة.",
  "const count = signal(2);\nconst doubled = computed(() => count() * 2);\ncount.set(3);\nconsole.log(doubled());", "6 (داخل سياق يستخدم signal وcomputed من @angular/core).",
  "count() تقرأ قيمة الإشارة، وset تضبطها. computed تحسب قيمة تابعة عند الحاجة ولا يلزم تعيينها يدويًا.",
  "استبدل count.set(3) بـ count.set(4) وتوقّع doubled().",
  "Angular signals track values; computed derives a value from its dependencies and updates when read after a dependency changes.");

const cli = fact("أوامر مشروع Angular", ["أمر", "مشروع", "خادم", "بناء", "npm", "cli"],
  "أوامر المشروع تنفّذ مهام محددة نيابةً عنك، مثل تشغيل خادم التطوير أو اختبار الكود. المهم تمييز وظيفة الأمر عن ملفات الكود التي تكتبها.",
  "فكّر في الأوامر كأزرار على لوحة تحكّم للمشروع؛ كل زر يطلب مهمة مختلفة من أدوات البناء.",
  "حدّد الأمر الذي شغّلته، وانظر إلى المخرجات لمعرفة المهمة التي نفّذها. افصل بين رسائل النجاح ورسائل الخطأ.",
  "npm run build", "إذا كان build مُعرّفًا بصورة صحيحة في package.json ونجح، تُنتج ملفات البناء.",
  "تشغيل npm start لخادم التطوير ليس نفس مهمة إنشاء بناء قابل للنشر. اختيار الأمر يعتمد على ما تريد فعله.",
  "اقرأ scripts في package.json وحدّد أمر البناء قبل محاولة تشغيله.",
  "npm scripts run project-defined development, build, and test tasks; a successful build creates output defined by the build configuration.");

const csOutput = { ...output, code: 'int price = 25;\nConsole.WriteLine(price);', detail: "Console.WriteLine تقرأ قيمة الوسيط وتعرضها في سطر في وحدة التحكم. لا تغيّر قيمة المتغير.", next: "غيّر 25 إلى 30 وتوقّع السطر الناتج.", anchors: [...output.anchors, "write"] };
const csCondition = { ...condition, code: 'int age = 16;\nif (age >= 18) Console.WriteLine("Adult");\nelse Console.WriteLine("Child");' };
const csLoop = { ...loop, code: 'for (int i = 0; i < 3; i++) {\n  Console.WriteLine(i);\n}' };
const csCollection = { ...collection, code: 'int[] marks = { 10, 20, 30 };\nConsole.WriteLine(marks[1]);' };
const csFunc = { ...func, code: 'int Double(int n) { return n * 2; }\nConsole.WriteLine(Double(4));', detail: "في المثال n يستقبل 4 عند استدعاء Double(4)، ويعيد return نتيجة الضرب.", next: "توقّع نتيجة Double(6) دون تغيير تعريف الدالة." };

const catalogs: Readonly<Record<string, readonly (readonly [TeachingFact, RegExp])[]>> = {
  js: [[asynchronous, /\b(?:promise|async|await)\b|وعود|متزامن/iu], [func, /\bfunction\b|دوال|دال[ةه]|return/iu], [loop, /\b(?:for|while)\b|حلق[ةه]|تكرار/iu], [condition, /\b(?:if|else|switch)\b|شرط|مقارن/iu], [collection, /\barray\b|مصفوف|\[\s*\d+\s*[,\]]/iu], [dom, /(?:dom|querySelector|addEventListener|onclick|textContent)|أحداث|نقر/iu], [objects, /\bobject\b|كائنات|الكائن|خصائص الكائن/iu], [output, /console\.log|\b(?:const|let|var)\b|متغير|طباعة|إخراج|مقدمة في لغة JavaScript/iu]],
  csharp: [[csFunc, /دوال|دال[ةه]|\breturn\b|\bmethod\b/iu], [csLoop, /\b(?:for|while|foreach)\b|حلق[ةه]|تكرار/iu], [csCondition, /\b(?:if|else|switch)\b|شرط|مقارن/iu], [csCollection, /\barray\b|مصفوف|\[\s*\]/iu], [csOutput, /Console\.Write|متغير|طباعة|\b(?:int|string|double)\b/iu]],
  html: [[form, /<(?:input|label|form)\b|نموذج|حقول|إدخال/iu], [html, /<\/?[a-z]|وسم|html/iu]],
  css: [[spacing, /\b(?:padding|margin)\b|مسافات/iu], [grid, /\bgrid\b|شبكة/iu], [flex, /\b(?:flex|flexbox|gap)\b|تخطيط/iu], [css, /css|\w[\w-]*\s*:\s*[^;]+;|تنسيق/iu]],
  database: [[join, /\bjoin\b|الربط|ربط الجداول/iu], [group, /\bgroup\s+by\b|\bcount\s*\(|تجميع/iu], [sorting, /\border\s+by\b|ترتيب النتائج/iu], [where, /\bwhere\b|فلترة|تصفية/iu], [sql, /\bselect\b|استعلام/iu]],
  angular: [[cli, /\bnpm\b|\bcli\b|أوامر|خادم التطوير/iu], [signals, /\bsignals?\b|\bcomputed\b|الإشارات/iu], [events, /\(click\)|\bevents?\b|أحداث|النقر/iu], [angular, /\{\{|interpolation|binding|ربط|قالب|مكوّن/iu]]
};
const defaults: Readonly<Record<string, TeachingFact>> = { js: output, csharp: csOutput, html, css, database: sql, angular };
export const teachingTracks = Object.freeze(Object.keys(defaults));

function text(value: unknown, limit = 300): string { return typeof value === "string" ? value.trim().slice(0, limit) : ""; }

function contextualFact(context: TeachingContext, submission: string): TeachingFact {
  const label = text(context.publicConcept || context.concept, 90) || "الفكرة الحالية";
  const line = text(submission, 3000).split(/\r?\n/).find(part => part.trim() && !/^\s*(?:\/\/|\/\*|#\s|<!--)/.test(part));
  const excerpt = text(line, 180);
  // Offer an experiment on a single literal rather than pretending to know a
  // result for a language construct that is not in the checked example bank.
  const literal = excerpt.match(/(?:=\s*|:\s*)(\d{1,3})(?=\s*(?:px\b|;|$))/);
  const variant = literal ? excerpt.replace(literal[0], literal[0].replace(literal[1], String(Number(literal[1]) + 1))) : excerpt;
  const action = literal ? "في نسخة من المثال، غيّر هذه القيمة وحدها. توقّع أثر التغيير ثم قارنه بما تراه عند التشغيل."
    : "اختر جزءًا واحدًا من هذا السطر في نسخة من المثال، وتتبّع وظيفته قبل إجراء أي تعديل.";
  const anchors = label.split(/[^\p{Letter}]+/u).filter(term => term.length > 3 && !["لغة", "العربية", "الحديثة"].includes(term)).slice(0, 8);
  return {
    label, anchors: anchors.length ? anchors : ["الأمر", "الكود", "النتيجة"],
    direct: `في درس «${label}»، حاول ربط التعليمة التي نفّذتها بأثر واحد تستطيع ملاحظته. عندما تعرف الجزء المسؤول عن هذا الأثر يمكنك استخدام الفكرة في مثال آخر دون حفظ الكود كله.`,
    analogy: `اعتبر هذا الجزء من الكود أمرًا صغيرًا تتوقع أثره مسبقًا. في فكرة «${label}» أنت تجرّب التغيير ثم تستخدم الناتج للتأكد من فهمك.`,
    trace: `حدّد الجزء المتعلّق بدرس «${label}»، ثم اقرأ القيمة أو الإعداد الذي يعتمد عليه، وأين يظهر أثره عند تشغيل المثال. ركّز على هذه العلاقة وحدها.`,
    code: variant || "", result: action,
    exampleCaption: "تجربة صغيرة على نفس الفكرة", resultLabel: "جرّب: ",
    detail: `قبل النظر إلى كل الكود، صف وظيفة الجزء الخاص بدرس «${label}» في جملة تبدأ بـ «يا كمبيوتر…». ثم اختبر هذا التفسير بتجربة واحدة.`,
    next: action,
    english: `Authored curriculum fact: ${text(context.lessonFact || context.explanation, 360)}. Purpose: ${text(context.whyUse, 180)}. Do not infer effects not supported by this fact. The displayed experiment is illustrative, not a verified runtime outcome.`
  };
}

export function teachingFact(context: TeachingContext = {}, submission = ""): TeachingFact {
  const track = context.track ?? "";
  const entries = catalogs[track] || [];
  const topic = text(context.publicConcept, 200);
  // Prefer the focus named by the lesson to incidental code in a larger example.
  const topicMatch = entries.find(([, pattern]) => pattern.test(topic));
  const taskMatch = entries.find(([, pattern]) => pattern.test(text(context.task, 500)));
  // Do not mistake incidental logging, markup or CSS in an advanced exercise
  // for its entire lesson. Supply the actual authored fact for unlisted topics.
  if (!topicMatch && !taskMatch && topic && (context.lessonFact || !submission)) return contextualFact(context, submission);
  const chosen = topicMatch || taskMatch || entries.find(([, pattern]) => pattern.test(text(submission, 4000)));
  const selected = chosen?.[0] || defaults[track] || output;
  if (selected !== output && selected !== csOutput) return selected;
  const source = text(submission, 4000);
  const declaration = track === "csharp"
    ? source.match(/\b(?:int|string|var|double)\s+([A-Za-z_$][\w$]{0,30})\s*=/)
    : source.match(/\b(?:const|let|var)\s+([A-Za-z_$][\w$]{0,30})\s*=/);
  if (!declaration) return selected;
  const name = declaration[1];
  const printer = track === "csharp" ? "Console.WriteLine" : "console.log";
  const log = source.includes(`${printer}(${name})`) || source.includes(`${printer}( ${name} )`);
  return { ...selected,
    direct: log ? `في الكود عندك، الاسم ${name} يرتبط بقيمة، وأمر ${printer} يقرأ تلك القيمة عند التنفيذ. بهذه الطريقة تغيّر القيمة في مكانها بدل إعادة كتابة أمر العرض.`
      : `الاسم ${name} في الكود يتيح الرجوع إلى القيمة في تعليمات لاحقة. الفائدة هي فصل تحديد القيمة عن استعمالها.`,
    trace: log ? `تتبّع ${name}: أين حُدِّدت قيمته أولًا؟ ثم أين يقرأها ${printer}؟ هاتان عمليتان مختلفتان: تحديد القيمة واستخدامها.` : selected.trace
  };
}

export function buildBenefitOptions(context: TeachingContext, submission: string, more = false, previous = -1): BenefitOption[] {
  const lesson = teachingFact(context, submission);
  const angles = [
    { label: "Explain the purpose directly in one small idea", summary: lesson.direct },
    { label: "Explain with an everyday analogy and a concrete example", summary: lesson.analogy },
    { label: "Trace one value or action from source to result", summary: lesson.trace }
  ];
  return angles.map((angle, index) => ({ ...lesson, modelLabel: more
    ? `${angle.label}; elaborate on the distinction and propose one experiment${index === previous ? " (this angle was already used)" : ""}`
    : angle.label,
    summary: more ? `${angle.summary} ${lesson.detail}` : angle.summary,
    detail: more && index !== previous ? (index === 0 ? lesson.detail : `${index === 1 ? lesson.analogy : lesson.trace} ${lesson.detail}`) : lesson.detail,
    angle: index }));
}

// A small model is not a dependable Arabic translator. Reject unusable text and
// keep the independently checked, model-selected explanation and example.
export function usableArabicNarration(value: unknown, option: TeachingFact, prior: string | readonly string[] = ""): boolean {
  const candidate = text(value, 500);
  if (typeof value !== "string" || value.trim().length > 420 || candidate.length < 35) return false;
  // Count Arabic letters independently: no modern regexp set flags needed.
  const arabicLetters = [...candidate].filter(char => /\p{Script=Arabic}/u.test(char) && /\p{Letter}/u.test(char)).length;
  const letters = candidate.match(/\p{Letter}/gu)?.length || 0;
  if (arabicLetters < 25 || arabicLetters < letters * .66 || !option.anchors.some(anchor => candidate.toLowerCase().includes(anchor.toLowerCase()))) return false;
  if (/[<>`{}\[\]]|https?:|\b(?:eval|fetch)\s*\(|\r|\n/.test(candidate) || candidate.split(/\s+/u).length > 65) return false;
  if (new Set(candidate.match(/\p{Script=Arabic}+/gu)).size < 5 || !/[.!؟؛。]$/.test(candidate)) return false;
  const canonical = (item: string): string => item.replace(/[\s\p{Punctuation}]/gu, "").toLowerCase();
  return !(Array.isArray(prior) ? prior : [prior]).some(copy => typeof copy === "string" && canonical(candidate) === canonical(copy)) && !/(.{12,})\1{2}/u.test(candidate);
}

export function hintOptions(context: TeachingContext, submission: string, stage: number, diagnostic = ""): readonly (readonly [string, string])[] {
  const lesson = teachingFact(context, submission);
  const specific = lesson.label;
  const task = text(context.task, 180);
  if (/quiz|diagnose|concept/.test(context.activity || "") || diagnostic === "concept") {
    return [
      ["Compare the choices to the effect in the lesson, without revealing the answer", `ركّز على ${specific}. أي اختيار يصف الأثر الذي شاهدته؟`],
      ["Trace the concept one step before choosing", `تتبّع المثال ذهنيًا خطوة واحدة قبل الاختيار. ماذا يحدث في فكرة «${specific}»؟`],
      ["Eliminate one answer that contradicts the observed behavior", "استبعد اختيارًا واحدًا يتعارض مع ما يفعله المثال. لا تختر الحل قبل أن ترى سبب الاستبعاد."]
    ];
  }
  return [
    ["Find the relevant line in the current code and predict its effect", `في فكرة «${specific}»، حدّد السطر المسؤول عن الأثر المطلوب، وتوقّع ما سيحدث عند تغييره.`],
    ["Work on only one part of the current task", task && stage > 1 ? `ارجع للمطلوب: «${task}». حدّد الجزء الوحيد الذي يلزم تعديله واترك الباقي كما هو.` : "قسّم المطلوب: عيّن الجزء الذي تريد تغييره فقط، ثم جرّبه قبل متابعة بقية الكود."],
    ["Use the lesson example to check one difference, not the full answer", `قارن محاولتك بمثال «${specific}». ${stage > 1 ? "راجع أول فرق في الصياغة أو القيمة قبل التشغيل." : "حدّد فرقًا واحدًا فقط قبل الكتابة."}`]
  ];
}
