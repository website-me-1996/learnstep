// Curated local retrieval: only select a teaching fact if the verified
// diagnostic contains the corresponding programming symbol. No network.
type Pair=readonly [string,string];
interface Entry{track:string;symbol:string;action:Pair;visual:Pair}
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
 {track:"angular",symbol:"save",action:["قارن اسم الدالة المرتبطة بحدث الضغط باسم الدالة في المكون.","Compare the click handler name with the method name in the component."],visual:["ضغط الزر ← اسم الدالة ← المكون","Click → method name → component"]}
];
export function retrievedHint(track:string,observed:Pair|undefined){
 if(!observed)return null;
 const words=observed.join(" ").split(/[^A-Za-z0-9_$]+/);
 return entries.find(e=>e.track===track&&words.includes(e.symbol))??null;
}
