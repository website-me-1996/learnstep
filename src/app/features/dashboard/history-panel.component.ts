import {Component,DestroyRef,computed,inject,input,signal} from "@angular/core";
import {RouterLink} from "@angular/router";
import {AppearancePreferencesService} from "../../core/services/appearance-preferences.service";
import {LearningHistoryService} from "../../core/services/learning-history.service";
import {LearnerProgressSnapshot} from "../../shared/models/learner-progress";
import {COURSE_TRACKS,isCourseTrack,type CourseTrack} from "../../shared/models/curriculum";
import {METHOD_IDS,METHODS,isMethod,historyReport,type StudyMethod} from "../../shared/models/learning-history";
import {names} from "../progress/growth";

@Component({selector:"learnstep-history-panel",imports:[RouterLink],templateUrl:"./history-panel.component.html",styleUrl:"./history-panel.component.css"})
export class HistoryPanelComponent{
 readonly data=input.required<LearnerProgressSnapshot>();
 readonly a=inject(AppearancePreferencesService);
 readonly history=inject(LearningHistoryService);
 readonly days=signal<30|90>(30);
 readonly track=signal<CourseTrack>("js");
 readonly method=signal<StudyMethod>("predict");
 readonly warning=signal(false);
 readonly revision=signal(0);
 readonly clock=signal(Date.now());
 constructor(){const timer=window.setInterval(()=>this.clock.set(Date.now()),15000);inject(DestroyRef).onDestroy(()=>window.clearInterval(timer));}
 readonly names=names;readonly tracks=COURSE_TRACKS;readonly methods=METHOD_IDS;readonly labels=METHODS;
 readonly record=computed(()=>{this.revision();const d=this.data();return this.history.read(d.profile.id,d.journal?.events??[],d.journal?.now??Date.now());});
 readonly report=computed(()=>{const r=this.record();return r?historyReport(r,this.data().journal?.now??Date.now(),this.days(),this.track()):null;});
 readonly session=computed(()=>{this.revision();const s=this.history.session();return s&&s.profile===this.data().profile.id&&s.end>this.clock()?s:null;});
 readonly max=computed(()=>Math.max(1,...(this.report()?.activity.map(d=>d.attempts)??[])));
 chooseTrack(e:Event){const v=(e.target as HTMLSelectElement).value;if(isCourseTrack(v))this.track.set(v);}
 chooseMethod(e:Event){const v=(e.target as HTMLSelectElement).value;if(isMethod(v))this.method.set(v);}
 start(){this.clock.set(Date.now());this.warning.set(!this.history.start(this.data().profile.id,this.track(),this.method()));this.revision.update(x=>x+1);}
 stop(){this.history.stop();this.revision.update(x=>x+1);}
 n(v:number|null){return v===null?this.a.text("غير متاح","Unavailable"):new Intl.NumberFormat(this.a.locale()==="en"?"en-US":"ar-EG").format(v);}
 date(at:number){return new Intl.DateTimeFormat(this.a.locale()==="en"?"en-US":"ar-EG",{dateStyle:"medium"}).format(at);}
 methodName(m:StudyMethod){return this.a.text(METHODS[m].ar,METHODS[m].en);}
}
