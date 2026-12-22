import { Component, computed, inject, signal } from "@angular/core";
import { ActivatedRoute, Router, RouterLink } from "@angular/router";
import { toSignal } from "@angular/core/rxjs-interop";
import { Lab, practiceTracks, practiceLabs, practiceLevels, practiceTopics } from "./engine/practice-catalog";
import { restoreCheckpoint } from "./engine/practice-checkpoint";
import { buildSteps } from "../lessons/web/engine/guided-web-steps";
import { restoreBuildAnswers } from "../lessons/web/engine/guided-web-engine";
import { AppearancePreferencesService } from "../../core/services/appearance-preferences.service";
import { LEARNER_STORAGE, LearnerStorageService } from "../../core/services/learner-storage.service";
import { BidiTextComponent } from "../../shared/components/bidi-text.component";

export function checkpoint(lab:Lab,raw:string|null){
  const saved=raw===null ? null : JSON.parse(raw);
  if(raw!==null && (!saved || !Array.isArray(saved.answers))) throw new Error("Invalid checkpoint");
  const total=lab.href ? buildSteps.length : lab.steps.length;
  const state=lab.href ? {answers:restoreBuildAnswers(saved?.answers),draft:saved?.draft} : restoreCheckpoint(lab,saved);
  const count=state.answers.length;
  return {count,total,done:count===total,started:count>0 || !!state.draft};
}

@Component({
  imports:[RouterLink,BidiTextComponent],templateUrl:"./catalog.component.html",styleUrl:"./workspace.css",
  host:{"(window:storage)":"refresh()"}
})
export class CatalogComponent {
  readonly a=inject(AppearancePreferencesService);
  private readonly router=inject(Router);
  private readonly route=inject(ActivatedRoute);
  private readonly params=toSignal(this.route.paramMap,{initialValue:this.route.snapshot.paramMap});
  private readonly query=toSignal(this.route.queryParamMap,{initialValue:this.route.snapshot.queryParamMap});
  private readonly learner=inject(LearnerStorageService);
  private readonly storage=inject(LEARNER_STORAGE);
  private readonly revision=signal(0);
  readonly tracks=practiceTracks;
  readonly names=Object.keys(practiceTracks);
  readonly levels=practiceLevels;
  readonly levelNames=Object.keys(practiceLevels);
  readonly topics=practiceTopics;
  readonly track=computed(()=>{
    const name=this.params().get("track")??"web";
    return this.names.includes(name)?name:"web";
  });
  readonly rows=computed(()=>{
    this.revision();
    const active=this.learner.activeProfile();
    return practiceLabs.filter(lab=>lab.track===this.track()).map(lab=>{
      try {
        if(!active.ok || !this.storage) throw new Error("Storage unavailable");
        const id=active.value.profile.id;
        const key=lab.href?"learnstep-guided-build-v1:"+id:"learnstep-practice-v1:"+id+":"+lab.id;
        return {lab,state:checkpoint(lab,this.storage.getItem(key))};
      } catch {return {lab,state:null};}
    });
  });
  readonly topicNames=computed(()=>Array.from(new Set(this.rows().map(row=>row.lab.topic))));
  readonly level=computed(()=>this.valid("level",this.levelNames));
  readonly topic=computed(()=>this.valid("topic",this.topicNames()));
  readonly completed=computed(()=>this.rows().filter(row=>row.state?.done).length);
  readonly warning=computed(()=>this.rows().some(row=>!row.state));
  readonly filtered=computed(()=>this.rows().filter(({lab})=>
    (!this.level() || lab.level===this.level()) && (!this.topic() || lab.topic===this.topic())));
  // Never recommend an unknown or already completed checkpoint. Respect active filters.
  readonly recommended=computed(()=>{
    const rows=this.filtered();
    return (rows.find(row=>row.state?.started && !row.state.done) ??
      rows.find(row=>row.state && !row.state.done))?.lab.id ?? null;
  });
  valid(key:string,options:string[]){
    const value=this.query().get(key)??"";
    return options.includes(value)?value:"";
  }
  refresh(){this.revision.update(n=>n+1);}
  filter(level:string,topic:string){
    void this.router.navigate([], {relativeTo:this.route,queryParams:{level:level||null,topic:topic||null},replaceUrl:true});
  }
  label(pair:[string,string]){return this.a.text(...pair);}
}
