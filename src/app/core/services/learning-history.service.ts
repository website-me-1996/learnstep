import {Injectable,inject,signal} from "@angular/core";
import {LEARNER_STORAGE,LearnerStorageService} from "./learner-storage.service";
import {isCourseTrack,type CourseTrack} from "../../shared/models/curriculum";
import {historyKey,historyRow,parseHistory,mergeHistory,isMethod,type StudyMethod,type HistoryRecord,type HistoryRow} from "../../shared/models/learning-history";
import type {LearnerWeeklyEvent} from "../../shared/models/learner-progress";
import {cleanWeeklyEvents} from "../../../../weekly-coach.js";

interface StudySession {profile:string;track:CourseTrack;method:StudyMethod;start:number;end:number}
@Injectable({providedIn:"root"})
export class LearningHistoryService{
 private readonly storage=inject(LEARNER_STORAGE) as Storage|null;
 private readonly profiles=inject(LearnerStorageService);
 private readonly activeSession=signal<StudySession|null>(null);
 readonly session=this.activeSession.asReadonly();
 readonly saveWarning=signal<string|null>(null);
 private current(profile:string){const active=this.profiles.activeProfile();return active.ok&&active.value.profile.id===profile;}
 private raw(profile:string):HistoryRecord|null{
  try{if(!this.storage)return null;const value=this.storage.getItem(historyKey(profile));return parseHistory(value===null?null:JSON.parse(value));}catch{return null;}
 }
 start(profile:string,track:CourseTrack,method:StudyMethod,now=Date.now()):boolean{
  if(!this.current(profile)||!isCourseTrack(track)||!isMethod(method)||!this.raw(profile))return false;
  this.activeSession.set({profile,track,method,start:now,end:now+30*60000});return true;
 }
 stop(){this.activeSession.set(null);}
 read(profile:string,weekly:readonly LearnerWeeklyEvent[],now=Date.now()):HistoryRecord|null{
  if(!this.current(profile))return null;
  const saved=this.raw(profile);if(!saved)return null;
  const rows=weekly.map(e=>historyRow(e)).filter((r):r is HistoryRow=>r!==null);
  return mergeHistory(saved,rows,now);
 }
 // Called after the existing journal write succeeds. Optional analytics never changes grading or rewards.
 capture(profile:string,weeklyJson:string,now=Date.now()):void{
  if(!this.storage||!this.current(profile))return;
  try{
   const saved=this.raw(profile);if(!saved)throw Error("invalid-history");
   const weekly=cleanWeeklyEvents(JSON.parse(weeklyJson),now) as LearnerWeeklyEvent[];
   const newest=weekly.at(-1);
   const session=this.activeSession();
   const method=newest&&session&&session.profile===profile&&session.track===newest.track&&newest.at>=session.start&&newest.at<session.end?session.method:null;
   const rows=weekly.map((e,i)=>historyRow(e,i===weekly.length-1?method:null)).filter((r):r is HistoryRow=>r!==null);
   this.storage.setItem(historyKey(profile),JSON.stringify(mergeHistory(saved,rows,now)));
   if(this.saveWarning()===profile)this.saveWarning.set(null);
  }catch{this.saveWarning.set(profile);}
 }
}
