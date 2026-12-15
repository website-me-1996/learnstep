import {isCourseTrack,type CourseTrack} from "./curriculum";
import type {LearnerWeeklyEvent} from "./learner-progress";

export const HISTORY_DAY=86400000;
export const HISTORY_LIMIT=1800;
export const HISTORY_BYTES=96*1024;
export const METHOD_IDS=["predict","trace","repair","recall"] as const;
export type StudyMethod=typeof METHOD_IDS[number];
export const METHODS:Record<StudyMethod,{ar:string;en:string;actionAr:string;actionEn:string}>={
 predict:{ar:"توقّع ثم نفّذ",en:"Predict then run",actionAr:"توقّع ناتج الكود قبل تشغيله، ثم قارن النتيجة.",actionEn:"Predict the output before running, then compare."},
 trace:{ar:"التتبّع البصري",en:"Visual tracing",actionAr:"تتبّع قيمة واحدة وارسم تغيرها خطوة بخطوة.",actionEn:"Trace one value and draw how it changes."},
 repair:{ar:"تصحيح تدريجي",en:"One-step repair",actionAr:"صحّح فرقًا واحدًا فقط في كل محاولة.",actionEn:"Fix just one difference in each attempt."},
 recall:{ar:"استرجاع دون نسخ",en:"Recall without copying",actionAr:"حاول كتابة مثال صغير من الذاكرة ثم تحقق منه.",actionEn:"Write a tiny example from memory, then check it."}
};
export type HistoryRow=[number,CourseTrack,string,string,0|1|2,0|1,string,StudyMethod|null];
export interface HistoryRecord {version:1;rows:HistoryRow[];droppedAt:number|null}
export const emptyHistory=():HistoryRecord=>({version:1,rows:[],droppedAt:null});
export const historyKey=(profile:string)=>"learnstep-history-v1:"+profile;
export const isMethod=(x:unknown):x is StudyMethod=>typeof x==="string"&&METHOD_IDS.some(m=>m===x);
const validId=(x:unknown,max:number):x is string=>typeof x==="string"&&x.length>0&&x.length<=max&&/^[a-zA-Z0-9_.:/-]+$/.test(x);
const allowedErrors=new Set(["","syntax","delimiter","typo","name","scope","type","concept","input","runtime","output","unchanged","incomplete","empty","limit","unsupported"]);
const excluded=new Set(["empty","limit","unsupported"]);
const key=(r:HistoryRow)=>JSON.stringify(r.slice(0,7));
const task=(r:HistoryRow)=>JSON.stringify(r.slice(1,4));
const day=(at:number)=>new Date(at).toISOString().slice(0,10);
export function historyRow(e:LearnerWeeklyEvent,method:StudyMethod|null=null):HistoryRow|null{
 if(!Number.isFinite(e.at)||e.at<=0||!isCourseTrack(e.track)||!validId(e.lessonId,160)||!validId(e.stepId,120))return null;
 if(!["attempt","prediction","hint"].includes(e.kind)||e.kind!=="hint"&&typeof e.passed!=="boolean")return null;
 const kind=e.kind==="attempt"?0:e.kind==="prediction"?1:2;
 const error=e.passed||kind===2?"":allowedErrors.has(e.error??"")?(e.error??""):"output";
 return [e.at,e.track,e.lessonId,e.stepId,kind,e.passed?1:0,error,kind===0&&isMethod(method)?method:null];
}
function validRow(r:unknown):r is HistoryRow{
 return Array.isArray(r)&&r.length===8&&Number.isFinite(r[0])&&r[0]>0&&isCourseTrack(r[1])&&validId(r[2],160)&&validId(r[3],120)&&[0,1,2].includes(r[4])&&[0,1].includes(r[5])&&allowedErrors.has(r[6])&&(r[7]===null||r[4]===0&&isMethod(r[7]));
}
export function parseHistory(raw:unknown):HistoryRecord|null{
 if(raw===null)return emptyHistory();
 if(!raw||typeof raw!=="object"||Array.isArray(raw))return null;
 const r=raw as Record<string,unknown>;
 if(r["version"]!==1||!Array.isArray(r["rows"])||r["rows"].length>HISTORY_LIMIT||!r["rows"].every(validRow)||!(r["droppedAt"]===null||typeof r["droppedAt"]==="number"&&Number.isFinite(r["droppedAt"])&&r["droppedAt"]>0))return null;
 return {version:1,rows:r["rows"],droppedAt:r["droppedAt"] as number|null};
}
export function mergeHistory(saved:HistoryRecord, incoming:readonly HistoryRow[],now:number):HistoryRecord{
 const cutoff=now-90*HISTORY_DAY;
 const byKey=new Map<string,HistoryRow>();
 for(const r of [...saved.rows,...incoming]){
  if(!validRow(r)||r[0]<=cutoff||r[0]>now)continue;
  const k=key(r),old=byKey.get(k);
  if(!old)byKey.set(k,r);
  else if(old[7]===null&&r[7]!==null)byKey.set(k,r);
 }
 const rows=[...byKey.values()].sort((a,b)=>a[0]-b[0]||key(a).localeCompare(key(b)));
 let droppedAt=saved.droppedAt!==null&&saved.droppedAt>cutoff?Math.min(saved.droppedAt,now):null;
 const remove=(count:number)=>{const removed=rows.splice(0,count);if(removed.length)droppedAt=Math.max(droppedAt??0,removed.at(-1)![0]);};
 if(rows.length>HISTORY_LIMIT)remove(rows.length-HISTORY_LIMIT);
 const result:HistoryRecord={version:1,rows,droppedAt};
 // Bounded compact records: prevent the analytics feature from exhausting account storage.
 while(new TextEncoder().encode(JSON.stringify(result)).length>HISTORY_BYTES&&rows.length){remove(Math.max(1,Math.ceil(rows.length/8)));result.droppedAt=droppedAt;}
 return result;
}
export function historyReport(history:HistoryRecord,now:number,days:30|90,track:CourseTrack){
 const cutoff=now-days*HISTORY_DAY;
 const rows=history.rows.filter(r=>r[0]>cutoff&&r[0]<=now);
 const attempts=rows.filter(r=>r[4]===0&&(r[5]===1||!excluded.has(r[6])));
 const tasks=new Map<string,{first:HistoryRow;passed:boolean;failed:boolean;recovered:boolean}>();
 for(const r of attempts){const k=task(r),v=tasks.get(k)??{first:r,passed:false,failed:false,recovered:false};if(r[5]){v.passed=true;if(v.failed)v.recovered=true;}else v.failed=true;tasks.set(k,v);}
 const buckets=new Map<string,{day:string;attempts:number;passed:number}>();
 for(const r of attempts){const d=day(r[0]),v=buckets.get(d)??{day:d,attempts:0,passed:0};v.attempts++;v.passed+=r[5];buckets.set(d,v);}
 // Compare distinct tasks only within one track. The first recorded attempt determines its cohort.
 // Previously attempted tasks outside the selected period are excluded from method comparisons.
 const seen=new Set<string>();
 const methods=new Map<StudyMethod,{tasks:number;passed:number;days:Set<string>}>();
 for(const r of history.rows){
  if(r[1]!==track||r[4]!==0||(!r[5]&&excluded.has(r[6]))||r[0]>now)continue;
  const k=task(r);if(seen.has(k))continue;seen.add(k);
  if(r[0]<=cutoff||!r[7])continue;
  const m=methods.get(r[7])??{tasks:0,passed:0,days:new Set<string>()};
  m.tasks++;m.passed+=r[5];m.days.add(day(r[0]));methods.set(r[7],m);
 }
 const capped=history.droppedAt!==null&&history.droppedAt>cutoff;
 const comparison=METHOD_IDS.map(method=>{const m=methods.get(method);return {method,tasks:m?.tasks??0,passed:m?.passed??0,days:m?.days.size??0,rate:m&&m.tasks>=5&&m.days.size>=3&&!capped?Math.round(m.passed*100/m.tasks):null};});
 const values=[...tasks.values()];
 return {days,earliest:rows[0]?.[0]??null,activeDays:buckets.size,attempts:attempts.length,tasks:tasks.size,passed:values.filter(v=>v.passed).length,recovered:values.filter(v=>v.recovered).length,
  firstRate:values.length?Math.round(100*values.filter(v=>v.first[5]===1).length/values.length):null,
  activity:[...buckets.values()].sort((a,b)=>a.day.localeCompare(b.day)),capped,comparison,comparable:comparison.filter(m=>m.rate!==null).length>=2};
}
