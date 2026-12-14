import {Component, DestroyRef, inject, input, signal} from "@angular/core";
import {modelConfiguration,publicTopicHint} from "../../../../public/oaw-runtime.js";
import {AppearancePreferencesService} from "../../core/services/appearance-preferences.service";

@Component({
  selector:"learnstep-public-hint",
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
    }`,
  styles:[`details{overflow-wrap:anywhere}button,summary{cursor:pointer;min-height:44px;color:var(--app-accent);font:inherit}button{background:var(--app-raised);border:1px solid var(--app-line);border-radius:.65rem}`]
})
export class PublicHintComponent {
  readonly track=input.required<string>();
  readonly title=input.required<string>();
  readonly a=inject(AppearancePreferencesService);
  readonly config=modelConfiguration();
  readonly busy=signal(false);
  readonly text=signal("");
  private controller?:AbortController;
  constructor(){inject(DestroyRef).onDestroy(()=>this.cancel());}
  cancel(){this.controller?.abort();}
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
