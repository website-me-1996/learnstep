import {AdaptiveComponent} from "../adaptive/adaptive.component";
import { Component, DestroyRef, HostListener, OnInit, computed, inject, signal } from "@angular/core";
import { RouterLink } from "@angular/router";
import { MasteryAnalysisResult } from "../../core/focus-ai";
import { HistoryPanelComponent } from "./history-panel.component";
import { SkillReviewComponent } from "./skill-review.component";
import { AppearancePreferencesService } from "../../core/services/appearance-preferences.service";
import { LearnerProgressService } from "../../core/services/learner-progress.service";
import { LearnerStorageService } from "../../core/services/learner-storage.service";
import { TrackCompletion, TrackCompletionService } from "../../core/services/track-completion.service";
import { LearnerProgressSnapshot } from "../../shared/models/learner-progress";
import { names } from "../progress/growth";
import { learningInsights, learningMethods } from "./learner-insights";

@Component({selector:"learnstep-dashboard",imports:[AdaptiveComponent,RouterLink,SkillReviewComponent,HistoryPanelComponent],templateUrl:"./dashboard.component.html",styleUrl:"./dashboard.component.css"})
export class DashboardComponent implements OnInit {
  readonly a=inject(AppearancePreferencesService);
  private readonly progress=inject(LearnerProgressService);
  private readonly storage=inject(LearnerStorageService);
  private readonly completion=inject(TrackCompletionService);
  private readonly destroy=inject(DestroyRef);
  private generation=0;
  readonly data=signal<LearnerProgressSnapshot|null>(null);
  readonly tracks=signal<TrackCompletion[]>([]);
  readonly mastery=signal<MasteryAnalysisResult|null>(null);
  readonly loading=signal(true);
  readonly error=signal(false);
  readonly names=names;
  readonly insights=computed(()=>{const j=this.data()?.journal;return j?learningInsights(j.events,j.now):null;});
  readonly method=computed(()=>{const p=this.insights()?.recurring;return p?learningMethods[p.family]:null;});
  readonly totals=computed(()=>{const rows=this.tracks();return rows.length===6&&rows.every(r=>r.completed!==null&&r.total!==null)?{completed:rows.reduce((s,r)=>s+r.completed!,0),total:rows.reduce((s,r)=>s+r.total!,0)}:null;});
  ngOnInit(){void this.refresh();}
  @HostListener("window:steplearn:progress-imported")
  @HostListener("window:steplearn:progress-saved")
  @HostListener("window:storage")
  async refresh(){
    const request=++this.generation;
    const result=this.progress.snapshot();
    this.data.set(result.ok?result.value:null);this.error.set(!result.ok);this.tracks.set([]);this.mastery.set(null);
    this.loading.set(result.ok);
    if(!result.ok)return;
    const profile=result.value.profile.id;
    let rows:TrackCompletion[]=[];
    try{rows=await this.completion.read(profile);}catch{}
    if(this.destroy.destroyed||request!==this.generation)return;
    const active=this.storage.activeProfile();
    if(!active.ok||active.value.profile.id!==profile){this.loading.set(false);this.error.set(true);this.data.set(null);return;}
    this.tracks.set(rows);
    void this.completion.computeMastery(profile, rows, result.value.journal?.events ?? [], track => names[track], "dashboard").then(masteryResult => {
      if (!this.destroy.destroyed && request === this.generation) {
        this.mastery.set(masteryResult);
      }
    });
    this.loading.set(false);
  }
  n(value:number|null){return value===null?this.a.text("غير متاح","Unavailable"):new Intl.NumberFormat(this.a.locale()==="en"?"en-US":"ar-EG").format(value);}
  label(family:string){const labels=({syntax:["الصياغة والأقواس","Syntax and delimiters"],names:["الأسماء والأنواع والنطاق","Names, types and scope"],trace:["تتبّع التنفيذ والناتج","Execution and output"],concept:["فهم المفهوم","Concept understanding"]} as Record<string,[string,string]>)[family]??[family,family];return this.a.text(labels[0],labels[1]);}
}
