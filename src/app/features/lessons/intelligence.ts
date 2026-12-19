// Concept retrieval only. The host owns grading and attempt feedback.
import {catalog} from './intelligence-catalog';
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
  ],
  "css-07-colors": [
    "CSS",
    "اكتب تصريحًا واحدًا يجعل لون النص أحمر.",
    "background-color: red;",
    "color: red;",
    "لون الحروف يتغيّر بخاصية color. الخلفية لها خاصية منفصلة.",
    "color: blue;",
  ],
  "js-23-js-for-loop": [
    "JavaScript",
    "اكتب حلقة for تبدأ من صفر وتطبع 0 ثم 1 ثم 2 باستخدام console.log وزيادة بمقدار واحد وشرط < أو <=.",
    "for(let i=0;i<=3;i++){console.log(i)}",
    "for(let i=0;i<3;i++){console.log(i)}",
    "يا كمبيوتر، اختبر الشرط قبل كل طباعة. أول مرة يفشل فيها الشرط تتوقف الحلقة.",
    "for(let n=1;n<3;n++){console.log(n)}",
  ],
  "database-069-inner-join": [
    "SQL",
    "أكمل شرط ON بمساواة DepartmentID في Students وفي Departments. استخدم اسمي الجدولين كاملين.",
    "Students.DepartmentID = Departments.ID",
    "Students.DepartmentID = Departments.DepartmentID",
    "يا كمبيوتر، لكل طالب ابحث عن القسم الذي يحمل نفس رقم القسم. مع INNER JOIN يختفي الطالب إن لم يوجد تطابق.",
    "Employees.BranchID = Branches.BranchID",
  ],
  "csharp-49-for-header": [
    "C#",
    "اكتب رأس for فقط. استخدم int وعدّادًا يبدأ من صفر ويزيد بواحد مع ++ ويتوقف قبل 3.",
    "for(int i=1;i<3;i++)",
    "for(int i=0;i<3;i++)",
    "يا كمبيوتر، عيّن قيمة البداية مرة واحدة. اختبر الشرط ثم نفّذ جسم الحلقة وزِد العدّاد.",
    "for(int n=2;n<5;n++)",
  ],
  "ng-interpolation": [
    "Angular",
    "اعرض قيمة المتغير name باستخدام الاستيفاء فقط.",
    "{ name }",
    "{{ name }}",
    "القالب يقرأ قيمة المتغير بين زوجين من الأقواس المعقوفة. كتابة الاسم بين علامتي اقتباس تعرض نصًا ثابتًا.",
    "{{ title }}",
  ],
};
export function norm(s: string) {
  return s
    .toLowerCase()
    .replace(/[ًٌٍَُِّْـ]/g, "")
    .replace(/[أإآ]/g, "ا")
    .replace(/ى/g, "ي");
}
const tokenList=(s:string)=>new Set(norm(s).split(/[^\p{L}\d#+]+/u));
let index:{x:Lesson; title:Set<string>; body:Set<string>}[]|undefined;
let tracks:Set<string>|undefined;
export function teach(q: string, trackId:string, evidence:string) {


  const s = norm(q.trim());
  const example=/مثال|example/.test(s)
  const diagnostic=/غلط|خطا|مش شغال|فين المشكل|error|wrong|تلميح|hint/.test(s)
  const track=/\bsql\b|\bjoin\b|جوين|ربط الجد|قواعد البيانات|قاعد[ةه] البيانات/.test(s)?'database':/\bhtml\b/.test(s)?'html':/\bcss\b/.test(s)?'css':/\b(js|javascript)\b|جافا ?سكري?بت/.test(s)?'js':/c#|سي شارب/.test(s)?'csharp':/angular|انجي?ولار/.test(s)?'angular':''
  if(!diagnostic){
    if(/(?:المفتاح الاجنبي|فورين كي|foreign key|\bfk\b)/.test(s)&&/فين|مكان|احط|متعدد|many|students|اقسام|طلاب/.test(s))return 'في علاقة واحد لمتعدد ضع المفتاح الأجنبي في جهة المتعدد. القسم له طلاب كثيرون، لذلك نخزن DepartmentID في Students.'+(example||/join|اربط/.test(s)?'\nSELECT Students.Name, Departments.DepartmentName FROM Students JOIN Departments ON Students.DepartmentID = Departments.DepartmentID;':'')
    if(/where/.test(s)&&/having/.test(s))return 'WHERE يفلتر الصفوف قبل التجميع. HAVING يفلتر المجموعات بعد التجميع.'+(example?'\nSELECT DepartmentID, COUNT(*) FROM Students WHERE Score >= 50 GROUP BY DepartmentID HAVING COUNT(*) >= 2;':'')
    if(/(?:left|ليفت)/.test(s)&&/(?:inner|انر|اينر)/.test(s)&&/join|جوين/.test(s))return 'INNER JOIN يعرض الصفوف المتطابقة فقط. LEFT JOIN يحتفظ أيضًا بصفوف اليسار غير المتطابقة ويعرض NULL في أعمدة اليمين.'+(example?'\nلو سارة بلا قسم مطابق، تظهر مع LEFT JOIN ولا تظهر مع INNER JOIN.':'')
    if(/\bjoin\b/.test(s)&&/\bfor\b/.test(s))return 'تقصد ربط الجداول في SQL أم حلقة for؟ اختر موضوعًا واحدًا لنبدأ.'
  }
  if(diagnostic || !s || /^(اشرح(لي| لي)?|وضح|مش فاهم|explain)$/.test(s))return evidence;
  if(/\bid\b|الايدي/.test(s)&&/class|كلاس/.test(s))return labs['html-25-id'][example?5:4]
  const explainTopic=(id:string)=>catalog.find(x=>x.id===id)?.concept||'حدّد الدرس المطلوب.'
  if(/\bleft\b/.test(s)&&/join/.test(s)){
    if(/inner|الفرق|مقارن/.test(s))return 'INNER JOIN يعرض الصفوف المتطابقة فقط. LEFT JOIN يحتفظ بكل صفوف الجدول الأيسر ويضع NULL في أعمدة اليمين عند غياب التطابق.'
    return example?'SELECT Students.Name, Departments.DepartmentName FROM Students LEFT JOIN Departments ON Students.DepartmentID = Departments.DepartmentID;':explainTopic('database-070-left-join')
  }
  for(const [name,id] of [['cross','074-cross'],['self','073-self'],['right','071-right-full'],['full','071-right-full']]){
    if(s.includes(name)&&s.includes('join'))return explainTopic('database-'+id+'-join')
  }
  if(/\bjoin\b|جوين|ربط الجد/.test(s))return example?'SELECT Students.Name, Departments.DepartmentName FROM Students INNER JOIN Departments ON Students.DepartmentID = Departments.DepartmentID;':labs['database-069-inner-join'][4]
  if(/\bwhile\b/.test(s)){
    if(/\bfor\b/.test(s))return 'في for تقدر تجمع البداية والشرط والتحديث في رأس الحلقة. في while تكتب الشرط فقط في الرأس وتحدد التحديث داخل الجسم عند الحاجة. الاثنتان تفحصان الشرط قبل كل دورة.'
    return explainTopic('js-24-js-while-loop')
  }
  if(/\bfor\b|(?:^|\s)(?:ال)?(?:لوب|حلقه|حلقة)(?:$|[\s؟])/.test(s))return labs[(track||trackId)==='csharp'?'csharp-49-for-header':'js-23-js-for-loop'][example?5:4]
  const words = [...new Set(norm(s)
    .split(/[^\p{L}\d#+]+/u)
    .filter(
      (w) =>
        w.length > 1 &&
        ![
          "ايه",
          "ازاي",
          "ليه",
          "يعني",
          "اشرح",
          "عاوز",
          "لي",
          "هو",
          "في",
          "مش",
          "فاهم",
          "الفرق",
          "بين",
          "what",
          "is",
          "the",
        ].includes(w),
    ))];
  index??=catalog.map(x=>({x,title:tokenList(x.title+' '+(x.skill||'')),body:tokenList(x.concept)}));
  tracks??=new Set(catalog.map(x=>x.track));
  const trackWords=new Set(['sql','html','css','js','javascript','c#','angular','انجولار','انجيولار','جافاسكربت','جافاسكريبت','جافا','سكربت','سكريبت','سي','شارب']);
  const conceptWords=track?words.filter(w=>!trackWords.has(w)):words;
  const terms=conceptWords.length?conceptWords:words;
  const scope=track||(tracks.has(trackId)?trackId:'');
  const ranked=index.filter(item=>!scope||item.x.track===scope)
    .map(({x,title,body})=>({x,n:terms.reduce((sum,w)=>sum+(title.has(w)?3:body.has(w)?1:0),0)}))
    .sort((a,b)=>b.n-a.n);
  const best=ranked[0];if(best?.n>=3&&best.n===ranked[1]?.n)return "تقصد أي درس؟ "+best.x.title+" أم "+ranked[1].x.title+"؟";
  return best?.n >= 3
    ? "من درس «" + best.x.title + "»\n" + best.x.concept
    : "مش متأكد من المقصود. اكتب اسم مفهوم مثل JOIN أو افتح الدرس واضغط اشرح.";
}
