import type {LearnerWeeklyEvent} from '../../shared/models/learner-progress';
export const day=86400000;
export const topics={
  loop:'حدود الحلقة',
  index:'فهرس المصفوفة',
  assign:'تغيّر القيمة',
  join:'مطابقة المفاتيح',
  filter:'تصفية الصفوف',
  html:'معرّف العنصر',
  css:'المسافات الداخلية',
  binding:'عرض المتغير في القالب',
  branch:'الشروط والقرار',
  func:'استدعاء الدالة والإرجاع',
  object:'الكائنات والخصائص',
  collection:'المكدّس والطابور والمجموعات',
  algo:'البحث والترتيب والخوارزميات',
  aggregate:'التجميع والعدّ في SQL',
  order:'الترتيب وتحديد النتائج',
  schema:'المفاتيح والقيود والمعاملات',
  structure:'بنية الصفحة والعناصر الدلالية',
  forms:'النماذج وحقول الإدخال',
  media:'الروابط والجداول والوسائط',
  selector:'المحددات وأسبقية القواعد',
  flexgrid:'تخطيط Flexbox و Grid',
  box:'أبعاد الصندوق والوحدات',
  signal:'الحالة التفاعلية بـ Signals',
  component:'المكونات والخدمات والتوجيه'
};
export type Topic=keyof typeof topics;
export const topicsEn:Record<Topic,string>={
  loop:'Loop bounds',
  index:'Array indexing',
  assign:'Value updates',
  join:'Key matching',
  filter:'Row filtering',
  html:'Element ID',
  css:'Padding spacing',
  binding:'Template binding',
  branch:'Conditionals & branching',
  func:'Function calls & return',
  object:'Objects & properties',
  collection:'Stacks, queues & sets',
  algo:'Search, sort & algorithms',
  aggregate:'SQL aggregation & counts',
  order:'Ordering & limits',
  schema:'Keys, constraints & transactions',
  structure:'Page structure & semantics',
  forms:'Forms & input fields',
  media:'Links, tables & media',
  selector:'Selectors & specificity',
  flexgrid:'Flexbox & Grid layout',
  box:'Box dimensions & units',
  signal:'Reactive state with Signals',
  component:'Components, services & routing'
};
export const topicGroups:readonly {label:string;labelEn:string;keys:readonly Topic[]}[]=[
  {label:'JavaScript و C#',labelEn:'JavaScript & C#',keys:['loop','index','assign','branch','func','object','collection','algo']},
  {label:'قواعد البيانات SQL',labelEn:'SQL Databases',keys:['join','filter','aggregate','order','schema']},
  {label:'HTML',labelEn:'HTML',keys:['html','structure','forms','media']},
  {label:'CSS',labelEn:'CSS',keys:['css','selector','flexgrid','box']},
  {label:'Angular',labelEn:'Angular',keys:['binding','signal','component']}
];
export type Method='visual'|'steps'|'recall'|'solo';
export interface Trial {topic:Topic;method:Method;ok:boolean;at:number;seed:number}
export function identify(track:string,label:string):Topic|null{
 const s=label.toLowerCase()
 if(track==='database'){
  if(/\bjoin\b|ربط|رابط|مطابق|مفتاح أجنبي|foreign.?key|علاق|erd|كيان|اختيارية/.test(s))return 'join'
  if(/where|filter|ترشيح|تصفية|فلتر|تصفّي|between|like|distinct|\bnull\b|\bin\b|and-or|case|coalesce|exists|مفقودة/.test(s))return 'filter'
  if(/group.?by|having|count|sum|avg|min-max|تجميع|تقرير|تقارير|reporting|مؤشر/.test(s))return 'aggregate'
  if(/order.?by|limit|offset|pagination|rank|row.?number|lag|lead|cte|recursive|subquery|scalar|correlated|فرعي|ترتيب|ترقيم|\bselect\b|أعمدة|سجل|جدول|مستعارة/.test(s))return 'order'
  if(/primary|unique|check|default|insert|update|delete|create|alter|1nf|2nf|3nf|normaliz|تطبيع|اعتماديات|begin|commit|rollback|acid|savepoint|deadlock|lost-update|transaction|معامل|index|فهرس|explain|injection|privilege|audit|dto|schema|natural.?key|surrogate.?key|system-analysis|database-design|قيود|تصميم|نظام|مشروع|بيانات|مفتاح|هوية|dbms|ملفات|حفظها|معلومة|جودة|متطلبات|مسؤولية|اختبار|مصلحة|مستخدم|أدوار|صلاحيات|أحداث|مدخلات|عملية|قاعدة العمل|قواعد العمل|قاموس|حالة|صيدلية|كاشير|مدرسة|معرف طبيعي|مُعرّف/.test(s))return 'schema'
 }
 if(track==='js'||track==='csharp'){
  if(/\bfor\b|while|foreach|حلق|تكرار|loop|break|continue/.test(s))return 'loop'
  if(/\bindex\b|array|مصفوف|فهرس|matrix|طول النص|string-index|destructuring/.test(s))return 'index'
  if(/\bif\b|else|switch|ternary|bool|شرط|شروط|منطقي|مقارن|قرار|comparison|logical|greater|less|equal|at-least|at-most|not-equal|validat/.test(s))return 'branch'
  if(/function|دال|دوال|return|parameter|argument|arrow|scope|hoisting|closure|استدعاء|معامل|نطاق|إرجاع|timer|code-block|كتل برمج/.test(s))return 'func'
  if(/stack|queue|hash|linked|dictionary|\bset\b|\bmap\b|weakset|weakmap|مكد|طابور|مجموع|خريطة|عقدة|هياكل|list-shift|remove-at|capacity|unique-service/.test(s))return 'collection'
  if(/search|sort|recursion|binary|linear|tree|heap|graph|bfs|dfs|algorithm|خوارزم|ترتيب|بحث|شجر|كومة|رسم بياني|محطات|استدعاء ذاتي|async|promise|fetch|ajax|jsonp|iterable|iterator|generator/.test(s))return 'algo'
  if(/متغير|إسناد|تعيين|variable|assignment|\blet\b|\bconst\b|\bvar\b|arithmetic|operator|division|cast|decimal|number|string|أول برنامج|احسب|اطبع|نفس السطر|أرقام|نص|بيانات|type|coercion|conversion|bigint|bitwise|math|date|temporal|regex|symbol|مدخل|سطر|try-parse|قراءة|undefined|nan|\bnull\b|مضروب|جمع|اجمع|ناتج|اعرض|سعر|رصيد|عدّاد/.test(s))return 'assign'
  if(/object|class|كائن|صنف|أصناف|حقل|constructor|منشئ|prototype|\bthis\b|مرجع|json|generic|proxy|module|dom|event|window|web-api|storage|error|debug|strict|style|best-practice|mistake|performance|reference|project|version|syntax|statement|comment|output|introduction|where-to|graphics|jquery|html-first|توليد|عناصر/.test(s))return 'object'
 }
 if(track==='html'){
  if(/\bid\b|معرّف|معرف العنصر|\bclass\b|فئات|attribute|خصائص/.test(s))return 'html'
  if(/form|input|button|نموذج|نماذج|إدخال|حقول|زر|أزرار|تفاعل/.test(s))return 'forms'
  if(/link|href|image|img|table|list|video|audio|svg|canvas|iframe|youtube|media|favicon|path|plug-in|روابط|صور|جداول|قوائم|وسائط|فيديو|صوت|مسارات|أيقونة|رسومات/.test(s))return 'media'
  if(/html|head|body|heading|paragraph|div|block|inline|semantic|layout|responsive|doctype|element|style|format|quot|comment|color|css|javascript|title|code|entit|symbol|emoji|charset|url|xhtml|بنية|وسم|وسوم|عنصر|عناصر|عناوين|عنوان|فقرات|فقرة|بطاقة|دلالية|تخطيط|مقدمة|تعليقات|نصوص|ألوان|رموز|ترميز/.test(s))return 'structure'
 }
 if(track==='css'){
  if(/padding|margin|حشو|مساف.*داخل|هامش|هوامش/.test(s))return 'css'
  if(/flex|grid|align|display|position|z-index|overflow|float|inline-block|column|responsive|media-quer|viewport|website-layout|تخطيط|شبك|مرن|محاذاة|تموضع|طبقات|تجاوب|شاشات/.test(s))return 'flexgrid'
  if(/box-model|box-sizing|height|width|unit|rem|calc|math-function|function|variable|property|transform|transition|animation|shadow|opacity|rounded|radius|filter|object-fit|object-position|mask|clip-path|image|button|pagination|tooltip|modal|gallery|sprite|dropdown|navigation|border|outline|أبعاد|وحدات|دوال|متغيرات|تحويل|انتقال|حركة|ظلال|شفافية|صور|أزرار|حدود/.test(s))return 'box'
  if(/selector|specificity|important|inheritance|pseudo|combinator|syntax|introduction|how-to|comment|error|color|background|text|font|icon|link|list|table|form|counter|optimization|accessibility|supports|محدد|أسبقية|وراثة|زائفة|قواعد|مقدمة|صياغة|ألوان|لون|خلفية|نص|خط|روابط|قوائم|جداول|نماذج|إتاحة/.test(s))return 'selector'
 }
 if(track==='angular'){
  if(/استيفاء|interpolation|ربط النص|عرض المتغير|property-binding|event-binding|two-way|ngmodel|pipe|template-variable|ربط/.test(s))return 'binding'
  if(/\bfor\b|@for|ngfor|حلق|تكرار|loop|empty/.test(s))return 'loop'
  if(/\bindex\b|array|tuple|مصفوف|فهرس/.test(s))return 'index'
  if(/signal|computed|effect|model\(|input\(|output\(|إشار|مشتق|تفاعلي|حالة|store|مستودع|seat|مقعد|مقاعد|تذكرة|حجز|سينما|checkout/.test(s))return 'signal'
  if(/function|دال|دوال|return|typed-function|generic|interface|type-alias|enum|null-safety/.test(s))return 'func'
  if(/component|standalone|module|bootstrap|ngif|@if|@else|@switch|@defer|control-else|service|inject|di|http|interceptor|interop|rxjs|observable|route|router|guard|form|validator|feedback|decorator|oop|typescript|test|vitest|performance|production|review|intro|template|style|alert|مكون|مكوّن|خدم|توجيه|مسار|نموذج|نماذج|حقن|شبكة|اختبار|مشروع|سينما|بناء|جودة|ترويسة|أصناف|تعدادات|زخارف|تنبيه|رسالة|شرطي/.test(s))return 'component'
 }
 return null
}
export function preferred(history:Trial[],topic:Topic,now:number){
 const recent=history.filter(t=>t.topic===topic&&t.at>now-28*day&&t.at<=now)
 function rate(method:Method){
  const samples=recent.filter(t=>t.method===method).slice(-12)
  const wins=samples.filter(t=>t.ok).length
  return {n:samples.length,wins,rate:wins/(samples.length||1),days:new Set(samples.map(t=>new Date(t.at).toDateString())).size}
 }
 const visual=rate('visual'),steps=rate('steps'),recall=rate('recall')
 const last=recent.at(-1)
 const enough=Math.min(visual.n,steps.n)>=3&&Math.min(visual.days,steps.days)>=2
 const best:'visual'|'steps'=visual.rate>steps.rate?'visual':'steps'
 const winner=enough&&Math.abs(visual.rate-steps.rate)>=.25&&Math.max(visual.rate,steps.rate)>=.65?best:null
 const streak=recent.slice(-2).filter(t=>t.ok).length===2
 const delay=last?.method==='recall'&&last.ok?7*day:day
 const due=!!last?.ok&&now-last.at>=delay
 const alternative=last?.method==='visual'?'steps':'visual'
 const tries=recent.filter(t=>t.method==='visual'||t.method==='steps')
 const next:Method=due?'recall':streak&&last?.method!=='solo'?'solo':last&&!last.ok&&last.method!=='recall'?alternative:
  winner&&tries.length%5!==0?winner:visual.n<steps.n?'visual':steps.n<visual.n?'steps':alternative
 return {visual,steps,recall,streak,next,winner,due,last,delay}
}
export function recommend(events:readonly LearnerWeeklyEvent[],history:Trial[],now:number){
 const skills=new Map<Topic,Map<string,{first:boolean;ok:boolean;help:boolean;failed:boolean;at:number}>>()
 const hinted=new Set<string>()
 for(const e of events.filter(x=>x.at<=now&&x.at>now-14*day).sort((a,b)=>a.at-b.at)){
  const id=JSON.stringify([e.track,e.lessonId,e.stepId])
  if(e.kind==='hint'){hinted.add(id);continue}
  if(e.kind!=='attempt'||typeof e.passed!=='boolean'||['empty','unsupported','limit'].includes(e.error||''))continue
  const topic=identify(e.track,[e.lessonId,e.concept,e.stepId].join(' '))
  if(!topic)continue
  if(!skills.has(topic))skills.set(topic,new Map())
  const items=skills.get(topic)!
  const prior=items.get(id)
  items.set(id,{first:prior?.first??(e.passed&&!hinted.has(id)),ok:e.passed,failed:!!prior?.failed||!e.passed,help:!!prior?.help||hinted.has(id),at:e.at})
 }
 const rows=(Object.keys(topics) as Topic[]).map(topic=>{
  const tasks=[...(skills.get(topic)?.values()??[])]
  const plan=preferred(history,topic,now)
  const pending=tasks.filter(t=>!t.ok).length
  const missed=tasks.filter(t=>t.failed).length
  const help=tasks.filter(t=>t.help).length
  const first=tasks.filter(t=>t.first).length
  const fresh=tasks.filter(t=>!t.ok&&t.at>(plan.last?.at??0)).length
  const priority=plan.due?5:plan.last&&!plan.last.ok?4:fresh?3:plan.streak?0:missed||help?2:tasks.length?1:0
  return {topic,priority,pending,missed,first,help,total:tasks.length}
 })
 return rows.sort((a,b)=>b.priority-a.priority||b.pending-a.pending||b.missed-a.missed)
}
export function readTrials(raw:string|null,now:number):Trial[]{
 const arr:unknown=JSON.parse(raw||'[]')
 if(!Array.isArray(arr))throw Error('invalid history')
 const seen=new Set<string>()
 return arr.slice(-300).filter((t):t is Trial=>{
  if(!t||typeof t.topic!=='string'||!Object.hasOwn(topics,t.topic)||!['visual','steps','recall','solo'].includes(t.method)||typeof t.ok!=='boolean'||!Number.isSafeInteger(t.at)||t.at>now||t.at<=now-28*day||!Number.isSafeInteger(t.seed)||t.seed<0||t.seed>=306||seen.has(t.topic+":"+t.seed))return false
  seen.add(t.topic+":"+t.seed);return true
 }).sort((a,b)=>a.at-b.at)
}
