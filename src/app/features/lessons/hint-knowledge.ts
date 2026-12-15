// Curated local retrieval: only select a teaching fact if the verified
// diagnostic contains the corresponding programming symbol. No network.
type Pair=readonly [string,string];
interface Entry{track:string;symbol:string;action:Pair;visual:Pair;context?:RegExp}
const entries:readonly Entry[]=[
 {track:"html",symbol:"id",action:["قارن معرّف العنصر المطلوب بالمعرّف الموجود في الكود حرفًا حرفًا.","Compare the required element ID with the current ID character by character."],visual:["العنصر ← المعرّف المطلوب ← المعرّف الحالي","Element → required ID → current ID"]},
 {track:"html",symbol:"alt",action:["راجع وصف الصورة البديل داخل وسم الصورة، دون تغيير مصدرها.","Inspect the image's alternative description without changing its source."],visual:["صورة ← وصف بديل","Image → alternative description"]},
 {track:"css",symbol:"width",action:["فرّق بين عرض العنصر وارتفاعه، ثم راجع الخاصية المطلوبة فقط.","Distinguish width from height and inspect only the required property."],visual:["عرض ↔ ارتفاع","Width ↔ height"]},
 {track:"js",symbol:"length",action:["جرّب تتبع أول وآخر فهرس في مصفوفة صغيرة وقارن شرط التوقف بهما.","Trace the first and last index of a tiny array and compare the stopping condition."],visual:["عدد العناصر ← آخر فهرس ← شرط التوقف","Item count → last index → stop condition"]},
 {track:"js",symbol:"return",action:["تتبّع القيمة المحسوبة من داخل الدالة إلى مكان استدعائها.","Trace the computed value from the function to its caller."],visual:["حساب القيمة ← إرجاعها ← المستدعي","Compute value → return → caller"]},
 {track:"database",symbol:"DepartmentID",action:["قارن مفتاح العلاقة في صف واحد من كل جدول قبل النظر إلى باقي الصفوف.","Compare the relationship key for one row in each table before checking other rows."],visual:["صف من الجدول الأول ← المفتاح ← صف من الجدول الثاني","First table row → key → second table row"]},
 {track:"database",symbol:"DESC",action:["قارن أول درجتين في الناتج؛ هل الأكبر قبل الأصغر؟","Compare the first two scores: does the larger one come first?"],visual:["الأكبر ← الأصغر","Larger → smaller"]},
 {track:"csharp",symbol:"total",action:["تتبّع الاسم من تعريف المتغير إلى مكان استخدامه في الطباعة.","Trace the variable name from its declaration to its use in printing."],visual:["تعريف ← استخدام ← طباعة","Declaration → use → print"]},
 {track:"angular",symbol:"price",action:["قارن الحقول المطلوبة في التعريف بالحقول التي كتبتها بالفعل.","Compare the required declaration fields with the fields actually written."],visual:["التعريف المطلوب ← الحقول الحالية","Required declaration → current fields"]},
 {track:"html",symbol:"email",context:/\blabel\b|تسمية/i,action:["قارن قيمة for في التسمية بمعرّف حقل الإدخال؛ ركّز على الاسمين فقط.","Compare the label's for value with the input ID. Focus on the two names only."],visual:["التسمية ← المعرّف ← حقل الإدخال","Label → identifier → input"]},
 {track:"css",symbol:"background",action:["افصل بين لون النص وخلفية العنصر؛ راجع الخاصية المسؤولة عن الخلفية فقط.","Separate text color from the element background. Inspect the background property only."],visual:["النص ↔ خلفية العنصر","Text ↔ element background"]},
 {track:"css",symbol:"justify",context:/flex|main.axis|المحور الرئيسي/i,action:["حدّد اتجاه المحور الرئيسي في الحاوية أولًا، ثم افحص خاصية محاذاة هذا المحور.","Identify the container's main axis, then inspect the alignment property for that axis."],visual:["الحاوية ← المحور الرئيسي ← المحاذاة","Container → main axis → alignment"]},
 {track:"js",symbol:"sum",context:/accumulat|overwrit|تجميع|تجميعي|يستبدل/i,action:["تتبّع قيمة sum قبل دورة واحدة وبعدها؛ هل احتفظت بما جُمع سابقًا؟","Trace sum before and after one iteration. Did it retain the earlier total?"],visual:["قبل الدورة ← قيمة جديدة ← بعد الدورة","Before iteration → new value → after iteration"]},
 {track:"database",symbol:"COUNT",context:/group|تجميع|تقسّم|قسم/i,action:["حدّد الصفوف التي تنتمي إلى قسم واحد، ثم توقّع العدد الخاص بهذا القسم قبل مقارنة الناتج.","Identify rows belonging to one department, then predict that department's count before comparing the result."],visual:["صفوف ← مجموعة واحدة ← عدد","Rows → one group → count"]},
 {track:"csharp",symbol:"age",context:/type|numeric|نوع|رقمي/i,action:["قارن نوع المتغير age بنوع القيمة التي تسندها إليه؛ لا تغيّر بقية الكود.","Compare the declared type of age with the type of its assigned value. Leave the rest unchanged."],visual:["الاسم ← النوع ← القيمة","Name → type → value"]},
 {track:"csharp",symbol:"Double",context:/return|إرجاع|ترجع/i,action:["ميّز بين طباعة القيمة وإرجاعها إلى مستدعي الدالة، ثم راجع نهاية الدالة.","Distinguish printing a value from returning it to the caller, then inspect the end of the method."],visual:["الدالة ← القيمة ← المستدعي","Method → value → caller"]},
 {track:"angular",symbol:"title",context:/template|component property|القالب|خاصية المكون/i,action:["قارن الاسم داخل القالب باسم الخاصية المعرّفة في المكون؛ غيّر موضعًا واحدًا فقط.","Compare the name in the template with the declared component property. Focus on a single location."],visual:["القالب ← اسم الخاصية ← المكون","Template → property name → component"]},
 {track:"angular",symbol:"save",action:["قارن اسم الدالة المرتبطة بحدث الضغط باسم الدالة في المكون.","Compare the click handler name with the method name in the component."],visual:["ضغط الزر ← اسم الدالة ← المكون","Click → method name → component"]}
];
export function retrievedHint(track:string,observed:Pair|undefined){
 if(!observed)return null;
 const diagnosis=observed.join(" ");
 const words=diagnosis.split(/[^A-Za-z0-9_$]+/);
 const matches=entries.filter(e=>e.track===track&&words.includes(e.symbol)&&(!e.context||e.context.test(diagnosis)));
 // Ambiguous evidence must not silently select the first entry.
 return matches.length===1?matches[0]:null;
}
