import { Component, DestroyRef, computed, inject, input, signal } from "@angular/core";
import { Router } from "@angular/router";
import { firstValueFrom } from "rxjs";
import { AppearancePreferencesService } from "../../core/services/appearance-preferences.service";
import { CurriculumDataService } from "../../core/services/curriculum-data.service";
import { LearnerStorageService } from "../../core/services/learner-storage.service";
import { isCourseTrack } from "../../shared/models/curriculum";
import type { LearnerWeeklyEvent, LearnerProgressSnapshot } from "../../shared/models/learner-progress";
import { names, report, lessonTarget } from "./growth";

const errors:Record<string,[string,string]>={
  syntax:["راجع صياغة التعليمة","Check statement syntax"],
  delimiter:["طابق علامات الفتح والإغلاق","Match delimiters"],
  typo:["راجع تهجئة الاسم","Check the spelling"],
  name:["طابق الاسم مع تعريفه","Match the name to its definition"],
  scope:["تتبّع نطاق المتغير","Trace the variable scope"],
  type:["راجع نوع القيمة","Check the value type"],
  input:["راجع ترتيب المدخلات","Check input order"],
  concept:["راجع الفكرة ثم أعد الاختيار","Review the concept and retry"],
  runtime:["تتبّع التنفيذ خطوة بخطوة","Trace the execution"],
  output:["قارن أول فرق في الناتج","Compare the first output difference"],
  unchanged:["غيّر الجزء المطلوب","Change the requested part"],
  incomplete:["أكمل الجزء الناقص","Complete the missing part"],
  empty:["محاولة فارغة","Empty attempt"],limit:["حد التشغيل","Runtime limit"],unsupported:["غير مدعوم","Unsupported"]
};

@Component({
  selector:"learnstep-growth",templateUrl:"./growth.component.html",styleUrl:"./growth.component.css"
})
export class GrowthComponent {
  readonly data=input.required<LearnerProgressSnapshot>();
  readonly mode=input<"all"|"focus"|"details">("all");
  readonly a=inject(AppearancePreferencesService);
  private readonly curriculum=inject(CurriculumDataService);
  private readonly reader=inject(LearnerStorageService);
  private readonly router=inject(Router);
  private readonly ref=inject(DestroyRef);
  readonly names=names;
  readonly report=computed(()=>{
    const journal=this.data().journal!;
    return report(journal.events,journal.now);
  });
  readonly filter=signal("");
  readonly limit=signal(10);
  readonly events=computed(()=>this.report().events.filter(event=>!this.filter() || event.track===this.filter()));
  readonly tracks=computed(()=>[...new Set(this.report().events.map(e=>e.track))]);
  readonly busy=signal(false);
  readonly warning=signal("");
  track(id:string){return isCourseTrack(id)?names[id]:id;}
  n(value:number){return new Intl.NumberFormat(this.a.locale()==="en"?"en-US":"ar-EG").format(value);}
  date(at:number){
    return new Intl.DateTimeFormat(this.a.locale()==="en"?"en-US":"ar-EG",
      {month:"short",day:"numeric",hour:"numeric",minute:"2-digit"}).format(at);
  }
  description(e:LearnerWeeklyEvent){
    if(e.kind==="hint") return this.a.text("تلميح ","Hint ")+this.n(e.stage??1);
    if(e.kind==="prediction") return e.passed?this.a.text("توقع صحيح","Correct prediction"):this.a.text("توقع خاطئ","Incorrect prediction");
    if(e.passed) return this.a.text("اجتازت المحاولة التحقق","Passed");
    return e.error && Object.hasOwn(errors,e.error)?this.a.text(...errors[e.error]):this.a.text("راجع المحاولة","Review attempt");
  }
  async open(event:{track:string;lessonId:string}){
    if(this.busy()) return;
    this.busy.set(true);
    this.warning.set("");
    const {lessonId,track}=event;
    try {
      let route:string[]|undefined;
      if(lessonId==="guided-invitation") route=["/build-page"];
      else if(lessonId.startsWith("practice-")){
        const {practiceLabs}=await import("../practice/engine/practice-catalog");
        const lab=practiceLabs.find(l=>!l.href && "practice-"+l.id===lessonId);
        if(lab) route=["/practice",lab.track,lab.id];
      } else if(isCourseTrack(track)){
        const course=await firstValueFrom(this.curriculum.loadCourse(track));
        const id=lessonTarget(course.lessons,lessonId);
        if(id) route=["/learning-paths",track,id];
      }
      const active=this.reader.activeProfile();
      if(this.ref.destroyed) return;
      if(!route || !active.ok || active.value.profile.id!==this.data().profile.id || !await this.router.navigate(route)) throw new Error();
    } catch {
      this.warning.set(this.a.text("تعذّر فتح النشاط. راجع الملف النشط وتوفر الدرس.","Activity unavailable. Check the profile and course."));
    } finally {this.busy.set(false);}
  }
}
