import type { CourseLesson } from "../../../shared/models/curriculum";
import { parseLearnerCsharpProgress } from "../../../shared/models/learner-csharp-progress";
import { record } from "./special-storage";

export function openCsharp(raw:string|null, lesson:CourseLesson) {
  const value:unknown=raw===null ? {version:1,lessons:{}} : JSON.parse(raw);
  const revision=lesson.revision;
  if (!revision || !record(value) || !record(value["lessons"])) throw new Error("Invalid record");
  const lessons=value["lessons"];
  const old=lessons[lesson.id] ?? {};
  if (!record(old) || ["drafts","stdinDrafts","verified"].some(k=>old[k]!==undefined && !record(old[k]))) throw new Error("Invalid lesson");
  const parsed=parseLearnerCsharpProgress(value,[{...lesson,revision}]);
  if (!parsed.ok) throw new Error("Unsupported version");
  const saved=parsed.value.progress.lessons[lesson.id];
  const drafts:Record<string,string>={...saved?.drafts};
  const stdinDrafts:Record<string,string>={...saved?.stdinDrafts};
  const verified:Record<string,boolean>={...saved?.verified};
  const entry={...old,revision,step:saved?.step??0,furthest:saved?.furthest??0,completed:saved?.completed??false,
    artifact:saved?.artifact??null,stdin:saved?.stdin??"",drafts,stdinDrafts,verified};
  return {
    entry,
    serialize:()=>JSON.stringify({...value,activeLessonId:lesson.id,lessons:{...lessons,[lesson.id]:{
      ...entry,drafts:{...(old["drafts"] as object),...drafts},stdinDrafts:{...(old["stdinDrafts"] as object),...stdinDrafts},
      verified:{...(old["revision"]===revision ? old["verified"] as object : {}),...verified}
    }}})
  };
}

export function initialSource(lesson:CourseLesson,index:number,drafts:Record<string,string>):string {
  for(let i=index;i>=0;i--) {
    const step=lesson.steps[i];
    const source=drafts[step.id] ?? step.code ?? step.starterCode;
    if (source!==undefined) return source;
  }
  return "";
}
