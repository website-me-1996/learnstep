import { DestroyRef, Injectable, inject, signal } from "@angular/core";
import { localTutor } from "../../../../local-tutor.js";
import { recommendTutor, localTutorProfiles, advancedTutorAvailable } from "../../../../tutor-models.js";
import { cleanGeneratedHint, diagnosticSymbols } from "./generated-hint";
import { WeeklyCoachingSummary } from "../../shared/models/learner-progress";
import {chooseTrustedWorkout} from "../../../../hybrid-tutor-policy.js";

function snapshot() {
  return {
    profile: localTutor.profile, enabled: localTutor.enabled, state: localTutor.state,
    downloaded: localTutor.downloaded, lastFailure:localTutor.lastFailure, percent: localTutor.progress === undefined ? undefined :
      Math.max(0, Math.min(100, Math.round(localTutor.progress)))
  };
}

// Use only aggregate counts and the three curated descriptions. The model
// selects an index locally and cannot introduce a new exercise or URL.
export function weeklyInput(summary: WeeklyCoachingSummary) {
  if (!summary.enough || !summary.focus || summary.plan.length !== 3) return null;
  const {attempts, tasks, firstPass, passedTasks, recovered, unresolved, hints, predictions, correctPredictions, repeatedWeakness} = summary;
  return {
    purpose: "weekly", track: summary.focus.track, diagnostic: summary.focus.family,
    concept: "Weekly practice", stage: 1,
    evidence: {attempts, tasks, firstPass, passedTasks, recovered, unresolved, hints, predictions, correctPredictions, repeatedWeakness},
    options: summary.plan.map(option => option.label)
  };
}

// Only stable curated IDs can influence the default recommendation.
export function trustedWeeklyPlan(summary: WeeklyCoachingSummary) {
  if (!summary.focus) return null;
  const selected=chooseTrustedWorkout({...summary,family:summary.focus.family},summary.plan);
  return selected ? summary.plan[selected.index] : null;
}

@Injectable({providedIn:"root"})
export class LocalTutorService {
  readonly status = signal(snapshot());
  readonly models = localTutorProfiles;
  readonly advancedAvailable=advancedTutorAvailable(globalThis.location?.origin);
  readonly availableProfiles: Array<"light"|"balanced"|"advanced"> = ["light","balanced","advanced"];
  readonly suggested = signal<"light"|"balanced">("light");
  readonly unsaved = signal(false);

  constructor() {
    localTutor.configureWorker(()=>new Worker("/local-tutor-worker.js",{type:"module"}));
    inject(DestroyRef).onDestroy(localTutor.subscribe(() => this.status.set(snapshot())));
  }

  async recommend() {
    let free = 0;
    try {
      const estimate = await navigator.storage?.estimate();
      free = (estimate?.quota ?? 0) - (estimate?.usage ?? 0);
    } catch { /* The light model is recommended when storage estimates are unavailable. */ }
    this.suggested.set(recommendTutor(navigator, free));
  }

  select(value: string) {
    if(value==="advanced"&&!this.advancedAvailable)return;
    this.unsaved.set(!localTutor.selectModel(value));
  }

  toggle(on: boolean) {
    if (on) void localTutor.enable();
    else localTutor.disable();
    try {
      this.unsaved.set(localStorage.getItem("learnstep-local-tutor") !== (on ? "on" : "off") ||
        (localStorage.getItem("learnstep-tutor-profile") ?? "light") !== localTutor.profile);
    } catch { this.unsaved.set(true); }
  }

  async choose(summary: WeeklyCoachingSummary, current: () => boolean) {
    const input = weeklyInput(summary);
    const trusted=trustedWeeklyPlan(summary);
    if (!input || !trusted) return null;
    const index = await this.pick(input,current);
    // A model may corroborate the evidence-based workout; disagreement cannot
    // override it. Low-quality ranking is never treated as personalization.
    return index !== null && summary.plan[index]?.id===trusted.id ? trusted : null;
  }

  async composeHint(input:{options:string[];language:"ar"|"en";verifiedDiagnostic?:string},current:()=>boolean,onChoice:(index:number)=>void){
    if(input.options.length!==3||!localTutor.enabled||!current())return null;
    const profile=localTutor.profile;
    const active=()=>current()&&localTutor.enabled&&localTutor.profile===profile;
    const valid=(index:number)=>Number.isInteger(index)&&index>=0&&index<input.options.length;
    try{
      // Neither shipped profile produced reliable Arabic wording in the holdout.
      // Rank checked options only. Keep the full generation path for the benchmark.
      if((profile==="light"||profile==="balanced")&&input.language==="ar"){
        const choice=await localTutor.assess(input,{current:active,retryOnFailed:true});
        if(!active()||choice===null||!valid(choice))return null;
        onChoice(choice);
        return {choice,text:null,profile};
      }
      const result=await localTutor.compose(input,{current:active,retryOnFailed:true,onChoice:index=>{if(active()&&valid(index))onChoice(index);}});
      if(!active()||!result||!valid(result.choice))return null;
      return {choice:result.choice,text:cleanGeneratedHint(result.text,input.language,input.verifiedDiagnostic||input.options[result.choice],diagnosticSymbols(input.verifiedDiagnostic||input.options[result.choice])),profile};
    }catch{return null;}
  }

  async pick(input: {options:string[]}, current: () => boolean) {
    if (input.options.length !== 3 || !localTutor.enabled || !current()) return null;
    const index = await localTutor.assess(input, {current});
    return current() && index !== null && Number.isInteger(index) && index >= 0 &&
      index < input.options.length ? index : null;
  }
}
