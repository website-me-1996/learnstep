import type { LearnerWeeklyEvent } from "../../shared/models/learner-progress";

export const DAY = 86400000;
const excluded = new Set(["empty","limit","unsupported"]);
const groups: Record<string,string> = {syntax:"syntax",delimiter:"syntax",typo:"names",name:"names",scope:"names",type:"names",concept:"concept",input:"trace",runtime:"trace",output:"trace",unchanged:"trace",incomplete:"trace"};
const key = (e:LearnerWeeklyEvent) => JSON.stringify([e.track,e.lessonId,e.stepId]);
const date = (at:number) => new Date(at).toDateString();

export function learningInsights(source:readonly LearnerWeeklyEvent[], now:number) {
  const events=source.filter(e=>e.at>now-14*DAY && e.at<=now).slice().sort((a,b)=>a.at-b.at);
  const attempts=events.filter(e=>e.kind==="attempt" && typeof e.passed==="boolean" && (e.passed || !excluded.has(e.error??"")));
  const tasks=new Map<string,LearnerWeeklyEvent[]>();
  for(const e of attempts){const id=key(e); const list=tasks.get(id)??[];list.push(e);tasks.set(id,list);}
  const days=new Set(attempts.map(e=>date(e.at))).size;
  const span=attempts.length ? (attempts.at(-1)!.at-attempts[0].at)/DAY : 0;
  const capped=source.length>=600;
  const enough=!capped && tasks.size>=12 && days>=5 && span>=7;
  const errors=new Map<string,{tasks:Set<string>;days:Set<string>;example:LearnerWeeklyEvent}>();
  for(const e of attempts){
    if(e.passed)continue;
    const family=groups[e.error??""];
    if(!family)continue;
    const item=errors.get(family)??{tasks:new Set<string>(),days:new Set<string>(),example:e};
    item.tasks.add(key(e));item.days.add(date(e.at));item.example=e;errors.set(family,item);
  }
  const patterns=[...errors.entries()].map(([family,v])=>({family,steps:v.tasks.size,days:v.days.size,example:v.example}))
    .sort((a,b)=>b.steps-a.steps||b.days-a.days||a.family.localeCompare(b.family));
  const recurring=enough?patterns.find(p=>p.steps>=3&&p.days>=2)??null:null;
  const rows=[...tasks.values()];
  const recovered=rows.filter(row=>row.some((e,i)=>!e.passed&&row.slice(i+1).some(later=>later.passed))).length;
  const passed=rows.filter(row=>row.some(e=>e.passed)).length;
  const first=rows.filter(row=>row[0].passed).length;
  const pending=rows.filter(row=>!row.at(-1)!.passed).map(row=>row.at(-1)!).sort((a,b)=>b.at-a.at);
  function period(list:readonly LearnerWeeklyEvent[]){
    const seen=new Map<string,boolean>();
    for(const e of list)if(!seen.has(key(e)))seen.set(key(e),!!e.passed);
    return {tasks:seen.size,days:new Set(list.map(e=>date(e.at))).size,rate:seen.size?Math.round(100*[...seen.values()].filter(Boolean).length/seen.size):null};
  }
  const recent=period(attempts.filter(e=>e.at>now-7*DAY));
  const prior=period(attempts.filter(e=>e.at<=now-7*DAY));
  const comparable=!capped&&recent.tasks>=5&&prior.tasks>=5&&recent.days>=3&&prior.days>=3;
  return {attempts:attempts.length,tasks:tasks.size,days,span:Math.floor(span),capped,enough,passed,first,recovered,pending,patterns,recurring,recent,prior,comparable,
    hints:events.filter(e=>e.kind==="hint").length,
    predictions:events.filter(e=>e.kind==="prediction").length,
    excluded:events.filter(e=>e.kind==="attempt"&&!e.passed&&excluded.has(e.error??"")).length};
}

export const learningMethods:Record<string,{title:[string,string];action:[string,string]}> = {
  syntax:{title:["مثال صغير وتصحيح سطر واحد","Small example and one-line repair"],action:["قارن سطرًا واحدًا بمثال الدرس، صحّح فرقًا واحدًا، ثم شغّل الكود.","Compare one line with the lesson example, fix one difference, then run it."]},
  names:{title:["خريطة الاسم والنوع والقيمة","Name, type and value map"],action:["ارسم ثلاث خانات: الاسم والنوع والقيمة. تتبّع متغيرًا واحدًا من تعريفه إلى استخدامه.","Draw three boxes: name, type and value. Trace one variable from declaration to use."]},
  trace:{title:["توقّع ثم نفّذ ثم قارن","Predict, run, compare"],action:["توقّع ناتج سطرين، غيّر قيمة واحدة، ثم قارن أول اختلاف ظهر.","Predict the output of two lines, change one value, then compare the first difference."]},
  concept:{title:["اشرح الفكرة ثم جرّب","Explain the concept, then try"],action:["قل في جملة ماذا تطلب من الكمبيوتر، ثم اكتب مثالًا صغيرًا من دون نسخ الحل.","Say in one sentence what the computer should do, then write a tiny example without copying."]}
};
