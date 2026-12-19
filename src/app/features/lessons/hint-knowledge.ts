// Curated local retrieval: only select a teaching fact if the verified
// diagnostic contains the corresponding programming symbol. No network.
type Pair = readonly [string, string];
interface Entry { track: string; symbol: string; action: Pair; visual: Pair; context?: RegExp; }

const entries: readonly Entry[] = [
  // HTML
  { track: "html", symbol: "id", action: ["قارن معرّف العنصر المطلوب بالمعرّف الموجود في الكود حرفًا حرفًا.", "Compare the required element ID with the current ID character by character."], visual: ["العنصر ← المعرّف المطلوب ← المعرّف الحالي", "Element → required ID → current ID"] },
  { track: "html", symbol: "alt", action: ["راجع وصف الصورة البديل داخل وسم الصورة، دون تغيير مصدرها.", "Inspect the image's alternative description without changing its source."], visual: ["صورة ← وصف بديل (alt)", "Image → alternative text (alt)"] },
  { track: "html", symbol: "email", context: /\blabel\b|تسمية/i, action: ["قارن قيمة for في التسمية بمعرّف حقل الإدخال؛ ركّز على الاسمين فقط.", "Compare the label's for value with the input ID. Focus on the two names only."], visual: ["التسمية (for) ← المعرّف (id) ← حقل الإدخال", "Label (for) → identifier (id) → input"] },
  { track: "html", symbol: "href", action: ["تحقّق من كتابة خاصية href داخل وسم الرابط <a> وقيمتها بين علامتي تنصيص.", "Check that href is inside the <a> opening tag with its URL inside quotes."], visual: ["<a href=\"...\"> ← نص الرابط ← </a>", "<a href=\"...\"> → link text → </a>"] },
  { track: "html", symbol: "src", action: ["راجع مسار الملف في خاصية src وتأكّد من عدم وجود خطأ إملائي في اسمها.", "Check the file path inside src and make sure the attribute name is spelled correctly."], visual: ["الوسم ← src=\"المسار\" ← ظهور الوسيط", "Element → src=\"path\" → rendered media"] },
  { track: "html", symbol: "class", action: ["تأكّد من كتابة اسم الفئة داخل class بدقة دون مسافات أو حروف زائدة.", "Verify the exact class name inside class=\"...\" without extra characters."], visual: ["العنصر ← class=\"الاسم\" ← تنسيق CSS", "Element → class=\"name\" → CSS rule"] },

  // CSS
  { track: "css", symbol: "width", action: ["فرّق بين عرض العنصر وارتفاعه، ثم راجع الخاصية المطلوبة فقط.", "Distinguish width from height and inspect only the required property."], visual: ["عرض (width) ↔ ارتفاع (height)", "Width ↔ height"] },
  { track: "css", symbol: "background", action: ["افصل بين لون النص وخلفية العنصر؛ راجع الخاصية المسؤولة عن الخلفية فقط.", "Separate text color from the element background. Inspect the background property only."], visual: ["لون النص (color) ↔ الخلفية (background)", "Text color ↔ element background"] },
  { track: "css", symbol: "justify", context: /flex|main.axis|المحور الرئيسي/i, action: ["حدّد اتجاه المحور الرئيسي في الحاوية أولًا، ثم افحص خاصية محاذاة هذا المحور.", "Identify the container's main axis, then inspect the alignment property for that axis."], visual: ["الحاوية ← المحور الرئيسي ← justify-content", "Container → main axis → justify-content"] },
  { track: "css", symbol: "padding", action: ["فرّق بين المسافة الداخلية (padding) والهامش الخارجي (margin) حول الحدود.", "Distinguish inner space (padding) from outer space (margin) around the border."], visual: ["المحتوى ← padding ← الحدود ← margin", "Content → padding → border → margin"] },
  { track: "css", symbol: "margin", action: ["راجع الهامش الخارجي (margin) وتأكّد من كتابة الوحدة (مثل px أو rem) بعد الرقم.", "Check the outer margin property and ensure the numeric value includes a unit (e.g., px or rem)."], visual: ["الحدود ← margin ← العناصر المجاورة", "Border → margin → neighboring elements"] },
  { track: "css", symbol: "grid", action: ["تأكّد من تفعيل display: grid على الحاوية ثم راجع تعريف الأعمدة أو الفجوة.", "Ensure display: grid is set on the container, then inspect column tracks or gap."], visual: ["display: grid ← الأعمدة (columns) ← الفجوة (gap)", "display: grid → columns → gap"] },

  // JavaScript
  { track: "js", symbol: "length", action: ["جرّب تتبع أول وآخر فهرس في مصفوفة صغيرة وقارن شرط التوقف بهما.", "Trace the first and last index of a tiny array and compare the stopping condition."], visual: ["عدد العناصر (length) ← آخر فهرس (length - 1) ← شرط التوقف", "Item count (length) → last index (length - 1) → stop condition"] },
  { track: "js", symbol: "return", action: ["تتبّع القيمة المحسوبة من داخل الدالة إلى مكان استدعائها.", "Trace the computed value from the function to its caller."], visual: ["حساب القيمة ← return ← مكان الاستدعاء", "Compute value → return → caller"] },
  { track: "js", symbol: "sum", context: /accumulat|overwrit|تجميع|تجميعي|يستبدل/i, action: ["تتبّع قيمة sum قبل دورة واحدة وبعدها؛ هل احتفظت بما جُمع سابقًا؟", "Trace sum before and after one iteration. Did it retain the earlier total?"], visual: ["قبل الدورة ← جمع (+=) ← القيمة الجديدة", "Before iteration → accumulate (+=) → updated total"] },
  { track: "js", symbol: "const", action: ["تذكّر أن const يمنع إعادة إسناد المتغير؛ استخدم let إذا كانت القيمة ستتغيّر.", "Remember const cannot be reassigned; use let when the variable's value must change."], visual: ["ثابت (const) ↔ قابل للتغيير (let)", "Fixed binding (const) ↔ reassignable (let)"] },
  { track: "js", symbol: "filter", action: ["تحقّق أن دالة filter تُرجع شرطًا منطقيًا (true/false) لكل عنصر.", "Check that your filter callback returns a boolean condition (true/false) for each item."], visual: ["كل عنصر ← شرط (true/false) ← مصفوفة جديدة", "Each item → condition (true/false) → filtered array"] },

  // Database / SQL
  { track: "database", symbol: "DepartmentID", action: ["قارن مفتاح العلاقة في صف واحد من كل جدول قبل النظر إلى باقي الصفوف.", "Compare the relationship key for one row in each table before checking other rows."], visual: ["صف الجدول الأول ← DepartmentID ← صف الجدول الثاني", "First table row → DepartmentID → second table row"] },
  { track: "database", symbol: "DESC", action: ["قارن أول درجتين في الناتج؛ هل الأكبر قبل الأصغر؟", "Compare the first two scores: does the larger one come first?"], visual: ["الأكبر ← الأصغر (DESC)", "Larger → smaller (DESC)"] },
  { track: "database", symbol: "COUNT", context: /group|تجميع|تقسّم|قسم/i, action: ["حدّد الصفوف التي تنتمي إلى قسم واحد، ثم توقّع العدد الخاص بهذا القسم قبل مقارنة الناتج.", "Identify rows belonging to one department, then predict that department's count before comparing the result."], visual: ["صفوف ← مجموعة واحدة (GROUP BY) ← COUNT", "Rows → one group (GROUP BY) → COUNT"] },
  { track: "database", symbol: "HAVING", action: ["استخدم WHERE لتصفية الصفوف قبل التجميع، وHAVING لتصفية المجموعات بعد GROUP BY.", "Use WHERE to filter rows before grouping, and HAVING to filter groups after GROUP BY."], visual: ["WHERE (صفوف) ← GROUP BY ← HAVING (مجموعات)", "WHERE (rows) → GROUP BY → HAVING (groups)"] },
  { track: "database", symbol: "NULL", action: ["في SQL لا نختبر القيمة الفارغة بـ = NULL بل باستخدام IS NULL أو IS NOT NULL.", "In SQL, test missing values with IS NULL or IS NOT NULL instead of = NULL."], visual: ["عمود IS NULL ✅  |  عمود = NULL ❌", "column IS NULL ✅  |  column = NULL ❌"] },

  // C#
  { track: "csharp", symbol: "total", action: ["تتبّع الاسم من تعريف المتغير إلى مكان استخدامه في الطباعة.", "Trace the variable name from its declaration to its use in printing."], visual: ["تعريف (total) ← تحديث ← طباعة", "Declaration (total) → update → print"] },
  { track: "csharp", symbol: "age", context: /type|numeric|نوع|رقمي/i, action: ["قارن نوع المتغير age بنوع القيمة التي تسندها إليه؛ لا تغيّر بقية الكود.", "Compare the declared type of age with the type of its assigned value. Leave the rest unchanged."], visual: ["النوع (int) ← الاسم (age) ← القيمة الرقمية", "Type (int) → name (age) → numeric value"] },
  { track: "csharp", symbol: "Double", context: /return|إرجاع|ترجع/i, action: ["ميّز بين طباعة القيمة وإرجاعها إلى مستدعي الدالة، ثم راجع نهاية الدالة.", "Distinguish printing a value from returning it to the caller, then inspect the end of the method."], visual: ["الدالة ← return القيمة ← المستدعي", "Method → return value → caller"] },
  { track: "csharp", symbol: "WriteLine", action: ["تأكّد من كتابة Console.WriteLine بالحروف الكبيرة الصحيحة وإنهاء السطر بفاصلة منقوطة (;).", "Check exact casing of Console.WriteLine and end the statement with a semicolon (;)."], visual: ["Console.WriteLine(...) ← فاصلة منقوطة (;)", "Console.WriteLine(...) → semicolon (;)"] },

  // Angular
  { track: "angular", symbol: "price", action: ["قارن الحقول المطلوبة في التعريف بالحقول التي كتبتها بالفعل.", "Compare the required declaration fields with the fields actually written."], visual: ["التعريف المطلوب (price) ← الحقول الحالية", "Required declaration (price) → current fields"] },
  { track: "angular", symbol: "title", context: /template|component property|القالب|خاصية المكون/i, action: ["قارن الاسم داخل القالب باسم الخاصية المعرّفة في المكون؛ غيّر موضعًا واحدًا فقط.", "Compare the name in the template with the declared component property. Focus on a single location."], visual: ["القالب {{ title }} ← خاصية المكوّن (title)", "Template {{ title }} → component property (title)"] },
  { track: "angular", symbol: "save", action: ["قارن اسم الدالة المرتبطة بحدث الضغط باسم الدالة في المكون.", "Compare the click handler name with the method name in the component."], visual: ["(click)=\"save()\" ← دالة المكوّن save()", "(click)=\"save()\" → component method save()"] },
  { track: "angular", symbol: "signal", action: ["تذكّر أن قراءة قيمة الـ signal داخل القالب أو الكود تحتاج قوسين () مثل count().", "Remember reading a signal value in templates or code requires parentheses (), e.g. count()."], visual: ["signal(0) ← القراءة: count() ← التحديث: count.set(...)", "signal(0) → read: count() → update: count.set(...)"] }
];

export function retrievedHint(track: string, observed: Pair | undefined) {
  if (!observed) return null;
  const diagnosis = observed.join(" ");
  const words = diagnosis.split(/[^A-Za-z0-9_$]+/);
  const matches = entries.filter(e => e.track === track && words.includes(e.symbol) && (!e.context || e.context.test(diagnosis)));
  // Ambiguous evidence must not silently select the first entry.
  return matches.length === 1 ? matches[0] : null;
}
