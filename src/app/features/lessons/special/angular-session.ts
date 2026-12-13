import type { AngularWorkspaceRecord } from "../../../shared/models/angular-workspace";
import { record } from "./special-storage";
import { isAllowedProjectPath } from "./angular-snippets";

export type Files = Record<string,string>;
export type Mode = "project"|"playground";

function files(value:unknown):value is Files {
  return record(value) && Object.entries(value).every(([path,code]) =>
    isAllowedProjectPath(path) && !path.includes(":") && typeof code==="string" && code.length<=500000);
}

export function workspace(value:unknown,learnerId:string,starter:Files|undefined,lessonId:string) {
  const raw=value===null ? {version:1,progress:{},workspaces:{}} : value;
  if (!record(raw) || raw["version"]!==1 || !files(starter) ||
      (raw["learnerId"]!==undefined && raw["learnerId"]!==learnerId)) throw new Error("Invalid workspace");
  const p=raw["progress"], w=raw["workspaces"];
  if(!record(p) || !record(w) ||
    (p["completed"]!==undefined && (!Array.isArray(p["completed"]) || !p["completed"].every(x=>typeof x==="string"))) ||
    (p["stepByLesson"]!==undefined && !record(p["stepByLesson"])) ||
    (p["practiceSnapshots"]!==undefined && !record(p["practiceSnapshots"])) ||
    (w["project"]!=null && !files(w["project"])) ||
    ["playground","playgroundBaseline"].some(k=>w[k]!==undefined &&
      (!record(w[k]) || !Object.values(w[k]).every(files)))) throw new Error("Invalid workspace data");

  const data:AngularWorkspaceRecord={...raw,learnerId};
  const progress=data.progress??{};
  const spaces=data.workspaces??{};
  const project={...(spaces.project??starter)};
  const playground={...(spaces.playground?.[lessonId]??project)};
  const baseline={...(spaces.playgroundBaseline?.[lessonId]??playground)};
  const snapshots:Files={...(p["practiceSnapshots"] as Files)};
  return {data,progress,spaces,project,playground,baseline,snapshots};
}
