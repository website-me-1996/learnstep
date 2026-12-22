import {Component,DestroyRef,computed,inject,input,signal} from "@angular/core";
import {Router} from "@angular/router";
import {firstValueFrom} from "rxjs";
import {AppearancePreferencesService} from "../../core/services/appearance-preferences.service";
import {CurriculumDataService} from "../../core/services/curriculum-data.service";
import {LearnerStorageService} from "../../core/services/learner-storage.service";
import {LearnerProgressSnapshot} from "../../shared/models/learner-progress";
import {COURSE_TRACKS} from "../../shared/models/curriculum";
import {names,lessonTarget} from "../progress/growth";
import {SkillReview,skillReview} from "./skill-review";

@Component({selector:"learnstep-skill-review",templateUrl:"./skill-review.component.html",styleUrl:"./skill-review.component.css"})
export class SkillReviewComponent{
  readonly data=input.required<LearnerProgressSnapshot>();
  readonly a=inject(AppearancePreferencesService);
  private readonly curriculum=inject(CurriculumDataService);
  private readonly storage=inject(LearnerStorageService);
  private readonly router=inject(Router);
  private readonly destroy=inject(DestroyRef);
  readonly filter=signal("");
  readonly busy=signal(false);
  readonly warning=signal("");
  readonly names=names;
  readonly tracks=COURSE_TRACKS;
  readonly rows=computed(()=>{const j=this.data().journal;return j?skillReview(j.events,j.now):[];});
  readonly selected=computed(()=>this.rows().filter(r=>!this.filter()||r.track===this.filter()));
  readonly due=computed(()=>this.selected().filter(r=>r.dueAt!==null&&r.dueAt<=this.data().journal!.now));
  readonly shown=signal(6);
  n(value:number){return new Intl.NumberFormat(this.a.locale()==="en"?"en-US":"ar-EG").format(value);}
  date(at:number){return new Intl.DateTimeFormat(this.a.locale()==="en"?"en-US":"ar-EG",{month:"short",day:"numeric"}).format(at);}
  status(row:SkillReview){return row.status==="review"?this.a.text("يحتاج مراجعة","Review needed"):row.status==="practiced"?this.a.text("ممارسة متكررة ناجحة","Repeated successful practice"):this.a.text("أدلة أولية","Early evidence");}
  select(event:Event){const el=event.target;if(el instanceof HTMLSelectElement){this.filter.set(el.value);this.shown.set(6);this.warning.set("");}}
  showMore(){this.shown.update(v=>v+6);}
  async open(row:SkillReview){
    if(this.busy())return;
    this.busy.set(true);this.warning.set("");
    const profile=this.data().profile.id;
    try{
      let route:string[]|undefined;
      if(row.lessonId==="guided-invitation")route=["/build-page"];
      else if(row.lessonId.startsWith("practice-")){
        const {practiceLabs}=await import("../practice/engine/practice-catalog");
        const lab=practiceLabs.find(l=>!l.href&&"practice-"+l.id===row.lessonId);
        if(lab)route=["/practice",lab.track,lab.id];
      }else{
        const course=await firstValueFrom(this.curriculum.loadCourse(row.track));
        const id=lessonTarget(course.lessons,row.lessonId);
        if(id)route=["/learning-paths",row.track,id];
      }
      if(this.destroy.destroyed)return;
      const active=this.storage.activeProfile();
      if(!route||!active.ok||active.value.profile.id!==profile||this.data().profile.id!==profile||!await this.router.navigate(route))throw Error("unavailable");
    }catch{if(!this.destroy.destroyed)this.warning.set(this.a.text("تعذر فتح النشاط الأصلي. لم تتغير بياناتك.","Could not open the original activity. Your records are unchanged."));}
    finally{if(!this.destroy.destroyed)this.busy.set(false);}
  }
}
