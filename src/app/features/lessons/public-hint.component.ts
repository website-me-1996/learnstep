import {Component, DestroyRef, inject, input, signal} from "@angular/core";
import {RouterLink} from "@angular/router";
import {modelConfiguration,publicTopicHint} from "../../../../public/oaw-runtime.js";
import {AppearancePreferencesService} from "../../core/services/appearance-preferences.service";
import {LocalTutorService} from "../../core/services/local-tutor.service";

@Component({
  selector:"learnstep-public-hint",
  imports:[RouterLink],
  template:`
    @if(config){
      <details>
        <summary>{{a.text("تلميح خارجي عام عن الدرس (اختياري)","General external topic hint (optional)")}}</summary>
        <p>{{a.text("هذا التلميح لا يفحص محاولتك ولا يتحقق من صحة الحل.","This hint does not inspect your attempt or verify a solution.")}}</p>
        <p>{{a.text("سيُرسل اسم المسار وعنوان الدرس فقط إلى","Only the track and lesson title will be sent to")}} <bdi>{{config.endpoint}}</bdi></p>
        @if(busy()){
          <button (click)="cancel()">{{a.text("إلغاء الطلب","Cancel request")}}</button>
        }@else{
          <button (click)="request()">{{a.text("أوافق وأطلب تلميحًا","Allow and request hint")}}</button>
        }
        <p role="status" dir="auto">{{text()}}</p>
      </details>
    }@else{
      <details class="local-coach-fallback">
        <summary>{{a.text("مدرّب Learn Step الذكي يعمل تلقائياً لعدم وجود مفتاح خارجي","Learn Step Coach is active automatically (no external API key configured)")}}</summary>
        @if(tutor.status().enabled){
          <button type="button" (click)="requestLocal()">{{a.text("احصل على تلميح فوري من مدرّب Learn Step الذكي","Get an instant tip from Learn Step Coach")}}</button>
          @if(localHint()){
            <p role="status" dir="auto">{{localHint()}}</p>
          }
        }
        <p class="byok-link"><a routerLink="/settings">{{a.text("إضافة مزوّد خارجي اختياري (BYOK) من الإعدادات","Add an optional external BYOK provider in Settings")}}</a></p>
      </details>
    }`,
  styles:[`details{overflow-wrap:anywhere}.local-coach-fallback{font-size:.95rem}.byok-link{margin:.35rem 0 0;font-size:.875rem}.byok-link a{color:var(--app-accent);text-decoration:underline}button,summary{cursor:pointer;min-height:44px;color:var(--app-accent);font:inherit}button{background:var(--app-raised);border:1px solid var(--app-line);border-radius:.65rem}`]
})
export class PublicHintComponent {
  readonly track=input.required<string>();
  readonly title=input.required<string>();
  readonly a=inject(AppearancePreferencesService);
  readonly tutor=inject(LocalTutorService);
  readonly config=modelConfiguration();
  readonly busy=signal(false);
  readonly text=signal("");
  readonly localHint=signal("");
  private controller?:AbortController;
  constructor(){inject(DestroyRef).onDestroy(()=>this.cancel());}
  cancel(){this.controller?.abort();}
  requestLocal(){
    const res=this.tutor.diagnoseAttempt({
      profile:this.tutor.learnerProfile().profileId,
      track:this.track(),
      kind:"concept",
      task:this.title()
    });
    const pair=res.diagnosis.styles[res.style]??res.diagnosis.tier1;
    this.localHint.set(this.a.text(pair[0],pair[1]));
  }
  async request(){
    if(!this.config || this.busy() || this.config.endpoint!==modelConfiguration()?.endpoint) return;
    const controller=this.controller=new AbortController();
    this.busy.set(true);
    this.text.set(this.a.text("جارٍ طلب التلميح…","Requesting hint…"));
    try{
      const hint=await publicTopicHint({track:this.track(),title:this.title(),english:this.a.locale()==="en",signal:controller.signal});
      this.text.set(hint);
    }catch{
      this.text.set(controller.signal.aborted?this.a.text("أُلغي الطلب.","Cancelled."):
        this.a.text("تعذّر الحصول على رد صالح. تلميحات الدرس متاحة.","No valid response. Lesson hints remain available."));
    }finally{this.busy.set(false);}
  }
}
