import type { LearnerWeeklyEvent as Event } from "../../shared/models/learner-progress";
import { COURSE_TRACKS, type CourseLesson, type CourseTrack } from "../../shared/models/curriculum";

export const WEEK=7*86400000;
export const names:Record<CourseTrack,string>={
  html:"HTML", css:"CSS", js:"JavaScript", database:"SQL", csharp:"C#", angular:"Angular"
};
const excluded=new Set(["empty","unsupported","limit"]);

function metrics(events:readonly Event[]){
  const tasks=new Map<string,{first:boolean;last:Event;failed:boolean;recovered:boolean}>();
  let attempts=0;
  for(const event of events){
    if(event.kind!=="attempt" || (!event.passed && excluded.has(event.error??""))) continue;
    attempts++;
    const key=JSON.stringify([event.track,event.lessonId,event.stepId]);
    const task=tasks.get(key)??{first:!!event.passed,last:event,failed:false,recovered:false};
    task.last=event;
    if(!event.passed) task.failed=true;
    else if(task.failed) task.recovered=true;
    tasks.set(key,task);
  }
  const rows=[...tasks.values()];
  const first=rows.filter(item=>item.first).length;
  const pending=rows.filter(item=>!item.last.passed).map(item=>item.last).sort((a,b)=>b.at-a.at);
  return {attempts,tasks:tasks.size,first,rate:tasks.size?Math.round(first*100/tasks.size):null,
    recovered:rows.filter(row=>row.recovered).length,pending};
}

export function report(source:readonly Event[],now:number){
  const events=source.filter(e=>e.at>now-2*WEEK && e.at<=now).sort((a,b)=>a.at-b.at);
  const current=events.filter(e=>e.at>now-WEEK);
  const previous=events.filter(e=>e.at<=now-WEEK);
  const capped=source.length>=600;
  const rows=COURSE_TRACKS.map(track=>{
    const recent=metrics(current.filter(e=>e.track===track));
    const prior=metrics(previous.filter(e=>e.track===track));
    const comparable=!capped && recent.tasks>=3 && prior.tasks>=3;
    return {track,recent,prior,comparable};
  }).filter(row=>row.recent.tasks || row.prior.tasks);
  return {rows,capped,events:events.reverse(),pending:metrics(current).pending};
}

export function lessonTarget(lessons:readonly CourseLesson[],id:string){
  return lessons.find(item=>item.id===id || item.legacyId===id)?.id;
}
