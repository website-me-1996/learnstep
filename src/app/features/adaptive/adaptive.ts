import type {LearnerWeeklyEvent} from '../../shared/models/learner-progress';
export const day=86400000;
export const topics={
  loop:'حدود الحلقة',index:'فهرس المصفوفة',assign:'تغيّر القيمة',join:'مطابقة المفاتيح',filter:'تصفية الصفوف',html:'معرّف العنصر',css:'المسافات الداخلية',binding:'عرض المتغير في القالب'
};
export type Topic=keyof typeof topics;
export type Method='visual'|'steps'|'recall'|'solo';
export interface Trial {topic:Topic;method:Method;ok:boolean;at:number;seed:number}
export function identify(track:string,label:string):Topic|null{
 const s=label.toLowerCase()
 if(track==='database'){
  if(/\bjoin\b|ربط|مطابق|مفتاح أجنبي/.test(s))return 'join'
  if(/where|filter|ترشيح|تصفية|فلتر|تصفّي/.test(s))return 'filter'
 }
 if(['js','angular','csharp'].includes(track)){
  if(/\bfor\b|حلق|تكرار|loop/.test(s))return 'loop'
  if(/\bindex\b|array|مصفوف|فهرس/.test(s))return 'index'
  if(/متغير|إسناد|تعيين|variable|assignment/.test(s)&&track!=='angular')return 'assign'
 }
 if(track==='html'&&/\bid\b|معرّف|معرف العنصر/.test(s))return 'html'
 if(track==='css'&&/padding|حشو|مساف.*داخل/.test(s))return 'css'
 if(track==='angular'&&/استيفاء|interpolation|ربط النص|عرض المتغير/.test(s))return 'binding'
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
