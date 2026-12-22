import { Injectable, inject, signal } from "@angular/core";
import { readLinkCode } from "../../core/sync/progress-sync-client";
import { createProgressStore, mergeProgress, sameProgress } from "../../core/sync/progress-sync-data";
import { AngularWorkspaceStorageService } from "../../core/services/angular-workspace-storage.service";
import { LEARNER_STORAGE, LearnerStorageService } from "../../core/services/learner-storage.service";
import { ProgressSyncService } from "../../core/services/progress-sync.service";
import { AngularWorkspaceRecord } from "../../shared/models/angular-workspace";
import { LearnerStorageKeys } from "../../shared/models/learner-storage";

function dictionary(value:unknown):value is Record<string,unknown> {
  return !!value && typeof value==="object" && !Array.isArray(value);
}

function readRecords(storage:Storage, keys:LearnerStorageKeys, profileId:string) {
  const records=new Map<string,string|null>();
  for(const field of ["state","growth","csharp","weekly","stars"] as const) {
    const key=keys[field];
    const raw=storage.getItem(key);
    records.set(key,raw);
    if(raw===null) continue;
    const value=JSON.parse(raw);
    if(field==="weekly" || field==="stars"){
      if(!Array.isArray(value)) throw new Error("device_storage");
    } else if(!dictionary(value) || (field==="csharp" &&
      (value["version"]!==1 || !dictionary(value["lessons"])))) throw new Error("device_storage");
  }
  const adaptiveKey="learnstep-adaptive-v1:"+profileId;
  const adaptiveRaw=storage.getItem(adaptiveKey);
  records.set(adaptiveKey,adaptiveRaw);
  if(adaptiveRaw!==null && !Array.isArray(JSON.parse(adaptiveRaw))) throw new Error("device_storage");
  const coachKey="learnstep-coach-profile-v1:"+profileId;
  const coachRaw=storage.getItem(coachKey);
  records.set(coachKey,coachRaw);
  if(coachRaw!==null && !Array.isArray(JSON.parse(coachRaw))) throw new Error("device_storage");
  return records;
}

@Injectable({providedIn:"root"})
export class LinkedProgressService {
  private readonly reader=inject(LearnerStorageService);
  private readonly db=inject(AngularWorkspaceStorageService);
  private readonly api=inject(ProgressSyncService);
  private readonly active=this.reader.activeProfile();
  readonly profile=this.active.ok ? this.active.value.profile : null;
  private readonly storage=inject(LEARNER_STORAGE) as Storage|null;
  private readonly key="learnstep-sync-code-v1:"+this.profile?.id;
  private readonly timeKey="learnstep-sync-time-v1:"+this.profile?.id;

  private readonly autoKey="learnstep-auto-sync-v1:"+this.profile?.id;
  readonly running=signal(false);
  readonly automaticError=signal(false);

  automatic(){
    return !!this.link().code && this.device().getItem(this.autoKey)==="1";
  }

  setAutomatic(enabled:boolean,expected:string){
    if(!expected || this.link().code!==expected) throw new Error("changed");
    if(enabled) this.device().setItem(this.autoKey,"1");
    else this.device().removeItem(this.autoKey);
    this.automaticError.set(false);
  }

  async background(current:()=>boolean){
    if(this.running() || !current()) return false;
    try{
      if(!this.automatic()) return false;
      const {code,time}=this.link();
      if(!code || (time && Date.now()>=time && Date.now()-time<60000)) return false;
      await this.sync("now",code,()=>current() && this.automatic());
      this.automaticError.set(false);
      return true;
    }catch{
      if(current()) this.automaticError.set(true);
      return false;
    }
  }

  private device() {
    const now=this.reader.activeProfile();
    if(!now.ok || now.value.profile.id!==this.profile?.id || !this.storage) throw new Error("device_storage");
    return this.storage;
  }

  link(){
    const storage=this.device();
    const raw=storage.getItem(this.key);
    const code=readLinkCode(raw??"");
    if(raw!==null && !code) throw new Error("code");
    const time=Number(storage.getItem(this.timeKey));
    return {code,time:code && time>0 && Number.isFinite(new Date(time).getTime()) ? time : null};
  }

  unlink(expected:string){
    if(this.link().code!==expected) throw new Error("changed");
    const storage=this.device();
    storage.removeItem(this.autoKey);
    storage.removeItem(this.timeKey);
    this.automaticError.set(false);
    storage.removeItem(this.key);
  }

  private async workspace(id:string):Promise<AngularWorkspaceRecord>{
    const result=await this.db.read(id);
    if(!result.ok) throw new Error("device_storage");
    const raw=result.value;
    if(raw===null) return {version:1,learnerId:id,progress:{},workspaces:{}};
    if(!dictionary(raw) || raw["version"]!==1 || (raw["learnerId"]!==undefined && raw["learnerId"]!==id) ||
      !dictionary(raw["progress"]) || !dictionary(raw["workspaces"])) throw new Error("device_storage");
    const completed=raw["progress"]["completed"];
    if(completed!==undefined && (!Array.isArray(completed) || !completed.every(v=>typeof v==="string"))) throw new Error("device_storage");
    return raw;
  }

  async sync(mode:"create"|"join"|"now",input:string,current:()=>boolean){
    if(this.running()) throw new Error("changed");
    this.running.set(true);
    try{
      const link=await this.exchange(mode,input,current);
      this.automaticError.set(false);
      return link;
    }finally{this.running.set(false);}
  }

  private async exchange(mode:"create"|"join"|"now",input:string,current:()=>boolean){
    if(!this.active.ok) throw new Error("device_storage");
    const {profile:{id},keys}=this.active.value;
    const storage=this.device();
    const original=this.link().code;
    if((mode==="now" ? original!==input : !!original)) throw new Error("changed");
    const code=mode==="create" ? this.api.createLinkCode() : readLinkCode(input);
    if(!code) throw new Error("code");
    const ensure=(expected:string|null)=>{
      if(!current() || this.link().code!==expected) throw new Error("changed");
    };
    const snapshot=async()=>{
      const workspace=await this.workspace(id);
      const before=readRecords(storage,keys,id);
      const writes=new Map<string,string>();
      const store=createProgressStore({
        profileId:id,keys,
        storage:{getItem:key=>before.get(key)??null,setItem:(key,value)=>writes.set(key,value)},
        angular:{
          read:async()=>workspace.progress,
          write:async(_,progress)=>{
            ensure(code);
            if(sameProgress(progress,{completed:workspace.progress?.completed??[],lessonIndex:workspace.progress?.lessonIndex??0})) return true;
            const latest=await this.workspace(id);
            if(!sameProgress(latest,workspace)) throw new Error("changed");
            ensure(code);
            const next={...workspace,learnerId:id,progress:{...workspace.progress,...progress}};
            const saved=await this.db.write(id,next);
            return saved.ok && sameProgress(await this.workspace(id),next);
          }
        }
      });
      return {store,before,writes,local:await store.snapshot()};
    };
    const session=await this.api.createSession(code);
    const {local}=await snapshot();
    ensure(original);
    const {progress,savedAt}=await session.sync(local,{join:mode==="join"});
    ensure(original);
    // Retain a successful link even if a device runs out of space during import.
    if(mode!=="now") storage.removeItem(this.autoKey);
    storage.setItem(this.key,code);
    const latest=await snapshot();
    ensure(code);
    if(!sameProgress(mergeProgress(latest.local,progress),latest.local)){
      await latest.store.apply(progress,()=>{ensure(code);return true;});
      ensure(code);
      for(const [key,raw] of latest.before) if(storage.getItem(key)!==raw) throw new Error("changed");
      const applied:string[]=[];
      try {
        for(const [key,value] of latest.writes){
          storage.setItem(key,value);
          applied.push(key);
        }
      } catch {
        for(const key of applied.reverse()){
          const old=latest.before.get(key);
          if(old==null) storage.removeItem(key);
          else storage.setItem(key,old);
        }
        throw new Error("device_storage");
      }
      window.dispatchEvent(new Event("steplearn:progress-imported"));
    }
    // A read-only merge returns the old server timestamp. Throttle from
    // the successful local check so navigation does not poll on every click.
    if(savedAt) storage.setItem(this.timeKey,String(Date.now()));
    return this.link();
  }
}
