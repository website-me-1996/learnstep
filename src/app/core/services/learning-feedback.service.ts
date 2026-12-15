import {canonicalStar, distinctStars} from "../../../../reward-identity.js";
import { Injectable, inject, signal, DestroyRef } from "@angular/core";
import { LessonAgentsService } from "./lesson-agents.service";
import { createWeeklyJournal } from "../../../../weekly-coach.js";
import { LearningHistoryService } from "./learning-history.service";
import { AppearancePreferencesService } from "./appearance-preferences.service";
import { LEARNER_STORAGE, LearnerStorageService } from "./learner-storage.service";

interface Evidence {
  lessonId: string;
  lessonIndex?: number;
  publicConcept: string;
  stepId: string;
  activity: string;
  line?:number;
}

@Injectable({providedIn:"root"})
export class LearningFeedbackService {
  private readonly reader = inject(LearnerStorageService);
  private readonly storage = inject(LEARNER_STORAGE) as Storage | null;
  private readonly appearance = inject(AppearancePreferencesService);
  private readonly agents=inject(LessonAgentsService);
  private readonly history=inject(LearningHistoryService);
  private audio?: AudioContext;
  private timeout?:ReturnType<typeof setTimeout>;
  readonly celebrating=signal(false);
  constructor(){
    // Prime audio during a real user gesture; asynchronous validators can finish later.
    const prime=(event:Event)=>{
      if(event instanceof KeyboardEvent && !["Enter"," "].includes(event.key))return;
      const target=event.target;
      if(!(target instanceof Element) || !target.closest("button.check, button.submit, button.advance, button.choice"))return;
      if(!this.appearance.preferences().sound || !window.AudioContext)return;
      try{const audio=this.audio??=new AudioContext();if(audio.state==="suspended")void audio.resume().catch(()=>{});}catch{/* Audio is optional. */}
    };
    document.addEventListener("pointerdown",prime,true);
    document.addEventListener("keydown",prime,true);
    inject(DestroyRef).onDestroy(()=>{
      document.removeEventListener("pointerdown",prime,true);
      document.removeEventListener("keydown",prime,true);
      clearTimeout(this.timeout);
      if(this.audio && this.audio.state!=="closed") void this.audio.close();
    });
  }
  private celebrate(){
    clearTimeout(this.timeout);
    this.celebrating.set(true);
    this.timeout=setTimeout(()=>this.celebrating.set(false),1800);
  }

  async chime(): Promise<boolean> {
    if (!this.appearance.preferences().sound || !window.AudioContext) return false;
    try {
      const audio = this.audio ??= new AudioContext();
      if (audio.state === "suspended") await audio.resume();
      if (audio.state !== "running" || !this.appearance.preferences().sound) return false;
      [523.25,659.25,783.99].forEach((frequency,index) => {
        const tone = audio.createOscillator();
        const gain = audio.createGain();
        const time = audio.currentTime + .074*index;
        tone.frequency.value = frequency;
        gain.gain.setValueAtTime(.0001,time);
        gain.gain.exponentialRampToValueAtTime(.048-.009*index,time+.018);
        gain.gain.exponentialRampToValueAtTime(.0001,time+.23);
        tone.connect(gain).connect(audio.destination);
        tone.onended = () => { tone.disconnect(); gain.disconnect(); };
        tone.start(time);
        tone.stop(time+.24);
      });
      return true;
    } catch { return false; }
  }

  database(profile:string, task:Evidence, passed:boolean, errorType?:string, stage?:number): "star" | "recorded" | "failed" {
    return this.record(profile,"database",task,passed,errorType,stage);
  }

  record(profile:string, track:string, task:Evidence, passed:boolean, errorType?:string, stage?:number, reward:boolean|{track:string;stepId:string}=true): "star" | "recorded" | "failed" {
    if (!["html","css","js","database","csharp","angular"].includes(track)) return "failed";
    const active = this.reader.activeProfile();
    const store = this.storage;
    if (!store || !active.ok || active.value.profile.id !== profile || !task.lessonId) return "failed";
    const {weekly, stars} = active.value.keys;
    try {
      // Stage the legacy bounded journal so quota errors are observable by Angular.
      const previous = store.getItem(weekly);
      if (previous !== null && !Array.isArray(JSON.parse(previous))) return "failed";
      let next: string | undefined;
      const journal = createWeeklyJournal({storage:{
        getItem:() => previous,
        setItem:(_,value) => { next = value; }
      }});
      const kind = stage ? "hint" : ["predict","prediction"].includes(task.activity) ? "prediction" : "attempt";
      // Preserve the existing journal schema while translating validator-specific outcomes.
      const family = errorType === "partial" ? "incomplete" :
        ["extra","order","retry","snippet"].includes(errorType ?? "") ? "output" : errorType;
      journal.record(profile,{...task,track},kind,{passed,errorType:family,stage});
      if (next !== undefined) {
        store.setItem(weekly,next);
        this.history.capture(profile,next);
      }
      // Hint requests are not attempts. The agent never grants progress or stars.
      if(!stage) this.agents.record(profile,{
        track,lessonId:task.lessonId,stepId:task.stepId,concept:task.publicConcept,
        activity:task.activity
      },passed,errorType,task.line);
      let earned = false;
      if (reward && passed && !stage) {
        const raw = store.getItem(stars);
        const ledger: unknown = raw === null ? [] : JSON.parse(raw);
        if (!Array.isArray(ledger)) return "failed";
        const target = typeof reward === "object" ? reward : {track,stepId:task.stepId};
        const key = canonicalStar(JSON.stringify(["attempt",target.track,task.lessonId,target.stepId]));
        if(!key) return "failed";
        const identities=distinctStars(ledger);
        if (!identities.includes(key) && identities.length < 16000) {
          store.setItem(stars,JSON.stringify([...new Set(ledger),key]));
          earned = true;
          this.appearance.refreshStars();
          this.celebrate();
          void this.chime();
        }
      }
      window.dispatchEvent(new Event("steplearn:progress-saved"));
      return earned ? "star" : "recorded";
    } catch { return "failed"; }
  }
}
