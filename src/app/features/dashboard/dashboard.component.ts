import {AdaptiveComponent} from "../adaptive/adaptive.component";
import { Component, DestroyRef, HostListener, OnInit, computed, inject, signal } from "@angular/core";
import { RouterLink } from "@angular/router";
import { firstValueFrom } from "rxjs";
import {
  FocusLessonMeta,
  LessonMasteryRecord,
  MasteryAnalysisResult,
  TrackKey,
  analyzeMasteryAndRecommend
} from "../../core/focus-ai";
import { HistoryPanelComponent } from "./history-panel.component";
import { SkillReviewComponent } from "./skill-review.component";
import { AppearancePreferencesService } from "../../core/services/appearance-preferences.service";
import { CurriculumDataService } from "../../core/services/curriculum-data.service";
import { AngularWorkspaceStorageService } from "../../core/services/angular-workspace-storage.service";
import { LearnerProgressService } from "../../core/services/learner-progress.service";
import { LearnerStorageService } from "../../core/services/learner-storage.service";
import { TrackCompletion, TrackCompletionService, completedIds } from "../../core/services/track-completion.service";
import { LearnerProgressSnapshot } from "../../shared/models/learner-progress";
import { names } from "../progress/growth";
import { learningInsights, learningMethods } from "./learner-insights";

@Component({selector:"learnstep-dashboard",imports:[AdaptiveComponent,RouterLink,SkillReviewComponent,HistoryPanelComponent],templateUrl:"./dashboard.component.html",styleUrl:"./dashboard.component.css"})
export class DashboardComponent implements OnInit {
  readonly a=inject(AppearancePreferencesService);
  private readonly progress=inject(LearnerProgressService);
  private readonly storage=inject(LearnerStorageService);
  private readonly completion=inject(TrackCompletionService);
  private readonly curriculum=inject(CurriculumDataService);
  private readonly workspace=inject(AngularWorkspaceStorageService);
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
    void this.computeMastery(request, profile, rows, result.value.journal?.events ?? []);
    this.loading.set(false);
  }
  private async computeMastery(
    request: number,
    profileId: string,
    rows: TrackCompletion[],
    events: readonly { track: string; lessonId: string; kind: string; passed?: boolean; concept?: string }[]
  ): Promise<void> {
    try {
      const index = await firstValueFrom(this.curriculum.loadCompletionIndex());
      const growth = this.storage.read("growth", profileId);
      const csharp = this.storage.read("csharp", profileId);
      const angular = await this.workspace.read(profileId).catch(() => null);
      if (this.destroy.destroyed || request !== this.generation) return;

      const curriculumByTrack: Record<TrackKey, FocusLessonMeta[]> = {};
      const historyMap: Record<string, LessonMasteryRecord> = {};
      const lessonIdByLegacy = new Map<string, string>();
      const conceptByLessonId = new Map<string, string>();

      for (const ev of events) {
        if (ev.concept && !conceptByLessonId.has(ev.lessonId)) {
          conceptByLessonId.set(ev.lessonId, ev.concept);
        }
      }

      for (const course of index) {
        const saved = course.track === "angular" ? angular : course.track === "csharp" ? csharp : growth;
        const solvedSet = saved?.ok ? completedIds(course, saved.value) : null;
        curriculumByTrack[course.track] = course.lessons.map((lesson, idx) => {
          if (lesson.legacyId) {
            lessonIdByLegacy.set(lesson.legacyId, lesson.id);
          }
          if (solvedSet?.has(lesson.id)) {
            historyMap[lesson.id] = { ...(historyMap[lesson.id] ?? {}), solved: true, opened: true };
          }
          const title = conceptByLessonId.get(lesson.id)
            ?? (lesson.legacyId ? conceptByLessonId.get(lesson.legacyId) : undefined)
            ?? `${names[course.track]} #${idx + 1}`;
          return {
            id: lesson.id,
            trackKey: course.track,
            title,
            task: title
          };
        });
      }

      for (const ev of events) {
        const canonicalId = lessonIdByLegacy.get(ev.lessonId) ?? ev.lessonId;
        const rec = historyMap[canonicalId] ?? {};
        rec.opened = true;
        if (ev.kind === "attempt" && ev.passed === false) {
          rec.attempts = (rec.attempts ?? 0) + 1;
        }
        if (ev.kind === "hint") {
          rec.scaffoldUsed = true;
        }
        historyMap[canonicalId] = rec;
      }

      const activeRow = rows.find(r => r.next !== null) ?? rows[0];
      const currentTrack: TrackKey = activeRow?.track ?? "html";
      const trackLessons = curriculumByTrack[currentTrack] ?? [];
      const currentIdx = activeRow?.next
        ? Math.max(0, trackLessons.findIndex(l => l.id === activeRow.next))
        : 0;

      this.mastery.set(analyzeMasteryAndRecommend(historyMap, curriculumByTrack, currentTrack, currentIdx));
    } catch {
      if (!this.destroy.destroyed && request === this.generation) {
        this.mastery.set(null);
      }
    }
  }
  n(value:number|null){return value===null?this.a.text("غير متاح","Unavailable"):new Intl.NumberFormat(this.a.locale()==="en"?"en-US":"ar-EG").format(value);}
  label(family:string){const labels=({syntax:["الصياغة والأقواس","Syntax and delimiters"],names:["الأسماء والأنواع والنطاق","Names, types and scope"],trace:["تتبّع التنفيذ والناتج","Execution and output"],concept:["فهم المفهوم","Concept understanding"]} as Record<string,[string,string]>)[family]??[family,family];return this.a.text(labels[0],labels[1]);}
}
