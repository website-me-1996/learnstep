import { DestroyRef, Injectable, inject } from "@angular/core";
import { firstValueFrom } from "rxjs";
import {
  FocusLessonMeta,
  LessonMasteryRecord,
  MasteryAnalysisResult,
  TrackKey,
  analyzeMasteryAndRecommend
} from "../focus-ai";
import { CompletionTrack } from "../../shared/models/completion-index";
import { COURSE_TRACKS, CourseTrack } from "../../shared/models/curriculum";
import { lessonComplete } from "../../shared/models/web-progress";
import { parseLearnerGrowthResume } from "../../shared/models/learner-records";
import { parseLearnerCsharpProgress } from "../../shared/models/learner-csharp-progress";
import { CurriculumDataService } from "./curriculum-data.service";
import { LearnerStorageService } from "./learner-storage.service";
import { AngularWorkspaceStorageService } from "./angular-workspace-storage.service";

export interface TrackCompletion {track:CourseTrack; total:number|null; completed:number|null; percent:number|null; next:string|null}
export interface MasteryEvent { track: string; lessonId: string; kind: string; passed?: boolean; concept?: string; }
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
  private readonly destroyRef=inject(DestroyRef);
  private readonly curriculum=inject(CurriculumDataService);
  private readonly storage=inject(LearnerStorageService);
  private readonly workspace=inject(AngularWorkspaceStorageService);
  private cacheRevision=0;
  private readonly masteryCache=new Map<string,MasteryAnalysisResult|null>();
  constructor(){
    if(typeof window!=="undefined"){
      const invalidate=()=>this.invalidateMasteryCache();
      window.addEventListener("steplearn:progress-saved",invalidate);
      window.addEventListener("steplearn:progress-imported",invalidate);
      window.addEventListener("storage",invalidate);
      this.destroyRef.onDestroy(()=>{
        window.removeEventListener("steplearn:progress-saved",invalidate);
        window.removeEventListener("steplearn:progress-imported",invalidate);
        window.removeEventListener("storage",invalidate);
      });
    }
  }
  invalidateMasteryCache():void{
    this.cacheRevision+=1;
    this.masteryCache.clear();
  }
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
  async computeMastery(
    profileId:string,
    rows:TrackCompletion[],
    events:readonly MasteryEvent[],
    trackLabel?:(track:CourseTrack)=>string,
    cacheTag=""
  ):Promise<MasteryAnalysisResult|null>{
    const cacheKey=`${this.cacheRevision}:${profileId}:${cacheTag}:${events.length}:${rows.map(r=>`${r.track}:${r.completed??""}:${r.next??""}`).join("|")}`;
    if(this.masteryCache.has(cacheKey))return this.masteryCache.get(cacheKey)??null;
    const revision=this.cacheRevision;
    try{
      const index=await firstValueFrom(this.curriculum.loadCompletionIndex());
      const growth=this.storage.read("growth",profileId);
      const csharp=this.storage.read("csharp",profileId);
      const angular=await this.workspace.read(profileId).catch(()=>null);
      const curriculumByTrack:Record<TrackKey,FocusLessonMeta[]>={};
      const historyMap:Record<string,LessonMasteryRecord>={};
      const lessonIdByLegacy=new Map<string,string>();
      const conceptByLessonId=new Map<string,string>();
      for(const ev of events){
        if(ev.concept&&!conceptByLessonId.has(ev.lessonId))conceptByLessonId.set(ev.lessonId,ev.concept);
      }
      for(const course of index){
        const saved=course.track==="angular"?angular:course.track==="csharp"?csharp:growth;
        const solvedSet=saved?.ok?completedIds(course,saved.value):null;
        curriculumByTrack[course.track]=course.lessons.map((lesson,idx)=>{
          if(lesson.legacyId)lessonIdByLegacy.set(lesson.legacyId,lesson.id);
          if(solvedSet?.has(lesson.id)){
            historyMap[lesson.id]={...(historyMap[lesson.id]??{}),solved:true,opened:true};
          }
          const title=conceptByLessonId.get(lesson.id)
            ??(lesson.legacyId?conceptByLessonId.get(lesson.legacyId):undefined)
            ??`${trackLabel?trackLabel(course.track):course.track} #${idx+1}`;
          return {id:lesson.id,trackKey:course.track,title,task:title};
        });
      }
      for(const ev of events){
        const canonicalId=lessonIdByLegacy.get(ev.lessonId)??ev.lessonId;
        const rec=historyMap[canonicalId]??{};
        rec.opened=true;
        if(ev.kind==="attempt"&&ev.passed===false)rec.attempts=(rec.attempts??0)+1;
        if(ev.kind==="hint")rec.scaffoldUsed=true;
        historyMap[canonicalId]=rec;
      }
      const activeRow=rows.find(r=>r.next!==null)??rows[0];
      const currentTrack:TrackKey=activeRow?.track??"html";
      const trackLessons=curriculumByTrack[currentTrack]??[];
      const currentIdx=activeRow?.next?Math.max(0,trackLessons.findIndex(l=>l.id===activeRow.next)):0;
      const result=analyzeMasteryAndRecommend(historyMap,curriculumByTrack,currentTrack,currentIdx);
      if(revision===this.cacheRevision)this.masteryCache.set(cacheKey,result);
      return result;
    }catch{
      return null;
    }
  }
}
