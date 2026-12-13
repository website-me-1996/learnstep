import { CourseLesson } from "./curriculum";

type RecordMap = Record<string,unknown>;
export type WebPhase = "edit" | "experiment" | "diagnose" | "repair" | "project" | "complete";

export function lessonComplete(raw:RecordMap,id:string) {
  const [track,index] = id.split(":");
  const aliases = new RegExp("^(?:"+(track==="database" ? "db|database" : track)+")-"+(Number(index)+1)+"$","i");
  const done = raw["completed"];
  return Array.isArray(done) && done.some(x=>x===id || (typeof x==="string" && aliases.test(x)));
}

export function webPosition(raw:RecordMap,lesson:CourseLesson) {
  const id = lesson.legacyId!;
  const offset = 1 + (lesson.detailCount ?? 0);
  const steps = lesson.steps.length;
  const stage = (raw["stages"] as RecordMap | undefined)?.[id];
  const flow = (raw["lessonFlow"] as RecordMap | undefined)?.[id] as RecordMap | undefined;
  const unlocked = flow?.["unlocked"];
  let index = 0;
  if (Number.isSafeInteger(unlocked) && typeof unlocked === "number" && unlocked <= offset+steps+3) {
    index = Math.max(0,unlocked-offset);
  } else if (typeof stage==="number" && Number.isInteger(stage) && stage>=1 && stage<=6) {
    if (stage>=3) index = steps + stage - 3;
    else if (id.startsWith("html:")) index=stage;
    else if (stage===2) {
      const draft=(raw["drafts"] as RecordMap | undefined)?.[id];
      let source=lesson.code ?? "";
      for (const [i,step] of lesson.steps.entries()) {
        if(source===draft) { index=i; break; }
        if (step.from && step.to) source=source.replace(step.from,()=>step.to!);
      }
    }
  }
  const phase:WebPhase = lessonComplete(raw,id) ? "complete" : index < steps ? "edit" :
    index===steps ? "experiment" : index===steps+1 ? "diagnose" : index===steps+2 ? "repair" : "project";
  return {phase,index,offset};
}
