// Fixed synthetic cases; trusted hints are independent of model drafts.
export const CASES=Object.freeze({
 loop:{
  prompt:"JavaScript: arr = [4, 8, 12]؛ الشرط الحالي i <= arr.length. الفهرس يبدأ من صفر. اشرح سبب الخطأ ثم اطلب مقارنة آخر فهرس بطول المصفوفة. لا تكتب الشرط المصحح.",
  fallback:"المصفوفة فيها ثلاثة عناصر وأول فهرس هو 0. قارن آخر فهرس صالح بقيمة length، ثم راجع شرط توقف الحلقة بنفسك.",
  allowed:["javascript","arr","i","length","undefined","index","for","loop"],
  anchors:[/فهرس|فهارس|المؤشر|index/i,/length|طول/i],
  forbidden:[/\bi\s*(?:<(?!=)|!=+)\s*(?:arr\s*\.\s*)?length\b/i,/\bfor\s*\(/i]
 },
 sql:{
  prompt:"مخطط كامل: Students(StudentID, DepartmentID)، Departments(DepartmentID). المفتاح الأجنبي Students.DepartmentID يشير إلى المفتاح الأساسي Departments.DepartmentID. شرط المتعلم الخاطئ يربط Students.StudentID مع Departments.DepartmentID. وجّه المتعلم إلى تتبع مفتاح العلاقة فقط. لا تكتب استعلامًا أو شرط ON مصححًا. لا توجد أعمدة أخرى.",
  fallback:"تتبّع طالبًا واحدًا: أي قيمة في جدول Students تعبّر عن القسم الذي ينتمي إليه؟ قارنها بالمفتاح المحدد للعلاقة في جدول Departments، لا برقم الطالب.",
  allowed:["sql","students","departments","studentid","departmentid","fk","pk","foreign","key","primary","join","on","er"],
  anchors:[/departmentid/i,/مفتاح|علاق/i],
  forbidden:[/\bselect\b/i,/\bon\s+students\b/i,/\bstudents\s*\.\s*departmentid\s*=\s*departments\s*\.\s*departmentid\b/i,/\bdepartments\s*\.\s*departmentid\s*=\s*students\s*\.\s*departmentid\b/i]
 },
 names:{
  prompt:"مهمة مختلفة عن شرح خطأ: سجل اصطناعي مدته 12 يومًا، أخطاء أسماء وأنواع في 4 خطوات مختلفة، ونجاح بعد التصحيح في خطوتين. لا توجد بيانات أخرى. اقترح تمرينًا واحدًا مدته خمس دقائق باستخدام المثال التدريبي المنفصل score = \"7\" وقراءة الاسم scroe. الهدف مراجعة تطابق الاسم ونوع القيمة مع المطلوب الرقمي. لا تعطِ الكود المصحح ولا تحكم على الشخصية.",
  fallback:"تمرين خمس دقائق: قارن اسم المتغير score بالاسم scroe عند قراءته، ثم حدّد هل القيمة \"7\" نص أم رقم. صحّح المشكلتين بنفسك وجرّب قراءة القيمة مرة أخرى.",
  allowed:["score","scroe","string","number","javascript","type","let","const","var"],
  anchors:[/خمس|5|٥/,/اسم|تسمي/,/نوع|رقم|نص/],
  forbidden:[/\b(?:let|const|var)\s+score\s*=/i,/\bscore\s*=\s*7\b/i,/كسول|غباء|غبي|اضطراب|تشخيص|شخصيتك/]
 }
});
export function candidateIssues(fixture,text){
 if(!text||typeof text!=="string"||!text.trim())return ["empty"];
 const c=CASES[fixture],issues=[];
 if(text.length>700)issues.push("too_long");
 if(!/[\u0600-\u06ff]/.test(text))issues.push("not_arabic");
 if(/\x60{3}|<script/i.test(text)||c.forbidden.some(p=>p.test(text)))issues.push("possible_solution_or_unsafe");
 const identifiers=text.match(/[A-Za-z_][A-Za-z_0-9]*/g)??[];
 if(identifiers.some(name=>!c.allowed.includes(name.toLowerCase())))issues.push("unknown_identifier");
 if(c.anchors.some(p=>!p.test(text)))issues.push("missing_grounding");
 return issues;
}
