import { Injectable, inject } from "@angular/core";
import { firstValueFrom } from "rxjs";
import { CompletionTrack } from "../../shared/models/completion-index";
import { COURSE_TRACKS, CourseTrack } from "../../shared/models/curriculum";
import { lessonComplete } from "../../shared/models/web-progress";
import { parseLearnerGrowthResume } from "../../shared/models/learner-records";
import { parseLearnerCsharpProgress } from "../../shared/models/learner-csharp-progress";
import { CurriculumDataService } from "./curriculum-data.service";
import { LearnerStorageService } from "./learner-storage.service";
import { AngularWorkspaceStorageService } from "./angular-workspace-storage.service";

export interface TrackCompletion {track:CourseTrack; total:number|null; completed:number|null; percent:number|null; next:string|null}
function record(x:unknown):x is Record<string,unknown>{return !!x&&typeof x==="object"&&!Array.isArray(x);}
export function completedIds(course:CompletionTrack, raw:unknown):Set<string>|null {
  if(raw===null)return new Set();
  if(course.track==="angular"){
    if(!record(raw)||raw["version"]!==1||!record(raw["progress"]))return null;
    const ids=raw["progress"]["completed"]??[];
    if(!Array.isArray(ids)||!ids.every(x=>typeof x==="string"))return null;
    const saved=new Set(ids);
    return new Set(course.lessons.filter(l=>saved.has(l.id)).map(l=>l.id));
  }
  if(course.track==="csharp"){
    const lessons=course.lessons.map(l=>({...l,revision:l.revision??0}));
    if(lessons.some(l=>!l.revision))return null;
    const parsed=parseLearnerCsharpProgress(raw,lessons);
    if(!parsed.ok)return null;
    return new Set(course.lessons.filter(l=>parsed.value.progress.lessons[l.id]?.completed).map(l=>l.id));
  }
  const growth=parseLearnerGrowthResume(raw);
  if(!growth.ok)return null;
  if(!growth.value)return new Set();
  const model=growth.value;
  return new Set(course.lessons.filter(l=>!!l.legacyId&&lessonComplete(model.raw,l.legacyId)).map(l=>l.id));
}
@Injectable({providedIn:"root"})
export class TrackCompletionService {
  private readonly curriculum=inject(CurriculumDataService);
  private readonly storage=inject(LearnerStorageService);
  private readonly workspace=inject(AngularWorkspaceStorageService);
  async read(profileId:string):Promise<TrackCompletion[]> {
    const growth=this.storage.read("growth",profileId);
    const csharp=this.storage.read("csharp",profileId);
    const angular=await this.workspace.read(profileId).catch(()=>null);
    const index=await firstValueFrom(this.curriculum.loadCompletionIndex()).catch(()=>null);
    return COURSE_TRACKS.map(track=>{
      try{
        const course=index?.find(c=>c.track===track);
        if(!course)throw Error("completion index");
        const saved=track==="angular"?angular:track==="csharp"?csharp:growth;
        const ids=saved?.ok?completedIds(course,saved.value):null;
        return {track,total:course.totalLessons,completed:ids?.size??null,percent:ids?Math.floor(100*ids.size/course.totalLessons):null,next:ids?course.lessons.find(l=>!ids.has(l.id))?.id??null:null};
      }catch{return {track,total:null,completed:null,percent:null,next:null};}
    });
  }
}
