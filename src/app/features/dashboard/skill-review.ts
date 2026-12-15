import type {LearnerWeeklyEvent} from "../../shared/models/learner-progress";
import {isCourseTrack, type CourseTrack} from "../../shared/models/curriculum";

const DAY=86400000;
const excluded=new Set(["empty","unsupported","limit"]);
export type SkillStatus="observing"|"review"|"practiced";
export interface SkillReview {
  key:string; track:CourseTrack; lessonId:string; concept:string;
  steps:number; passed:number; independentDays:number; lastAt:number;
  dueAt:number|null; status:SkillStatus; unresolved:number;
}
const dayKey=(at:number)=>new Date(at).toDateString();
const task=(e:LearnerWeeklyEvent)=>JSON.stringify([e.track,e.lessonId,e.stepId]);
/** Observable evidence, not a mastery score or psychological classification. */
export function skillReview(source:readonly LearnerWeeklyEvent[],now:number):SkillReview[]{
  const events=source.filter(e=>isCourseTrack(e.track)&&Number.isFinite(e.at)&&e.at>now-14*DAY&&e.at<=now)
    .slice().sort((a,b)=>a.at-b.at);
  const groups=new Map<string,LearnerWeeklyEvent[]>();
  for(const e of events){
    if(e.kind!=="attempt"&&e.kind!=="hint")continue;
    if(e.kind==="attempt"&&(typeof e.passed!=="boolean"||(!e.passed&&excluded.has(e.error??""))))continue;
    const key=JSON.stringify([e.track,e.lessonId]);
    const list=groups.get(key)??[];list.push(e);groups.set(key,list);
  }
  const out:SkillReview[]=[];
  for(const [key,group] of groups){
    const attempts=group.filter(e=>e.kind==="attempt");
    if(!attempts.length)continue;
    const latest=new Map<string,LearnerWeeklyEvent>();
    const dayAttempts=new Map<string,{first:LearnerWeeklyEvent;hint:boolean}>();
    const hints=new Set<string>();
    for(const e of group){
      const id=task(e),k=JSON.stringify([dayKey(e.at),id]);
      if(e.kind==="hint"){hints.add(k);continue;}
      latest.set(id,e);
      if(!dayAttempts.has(k))dayAttempts.set(k,{first:e,hint:hints.has(k)});
    }
    const goodDays=new Set([...dayAttempts.values()].filter(v=>v.first.passed&&!v.hint).map(v=>dayKey(v.first.at)));
    const values=[...latest.values()];
    const unresolved=values.filter(e=>!e.passed).length;
    const last=attempts.at(-1)!;
    const interval=goodDays.size>=3?7:goodDays.size===2?3:1;
    // A same-day repeat never increases the interval. Failed latest steps take priority.
    const dueAt=unresolved?last.at:last.at+interval*DAY;
    const status:SkillStatus=unresolved?"review":values.length>=3&&goodDays.size>=2?"practiced":"observing";
    out.push({key,track:last.track as CourseTrack,lessonId:last.lessonId,concept:last.concept||last.lessonId,
      steps:values.length,passed:values.length-unresolved,independentDays:goodDays.size,lastAt:last.at,dueAt,status,unresolved});
  }
  return out.sort((a,b)=>(a.dueAt??Infinity)-(b.dueAt??Infinity)||b.unresolved-a.unresolved||a.key.localeCompare(b.key));
}
