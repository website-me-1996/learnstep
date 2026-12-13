import {Component,inject,signal} from "@angular/core";
import {DEFAULT_MODEL,modelConfiguration,setModelConfiguration} from "../../../../public/oaw-runtime.js";
import {AppearancePreferencesService} from "../../core/services/appearance-preferences.service";

@Component({
  selector:"learnstep-model-panel",
  template:`
    <details>
      <summary>{{a.text("مزوّد ذكاء اصطناعي خارجي اختياري","Optional external AI provider")}}</summary>
      <p>{{a.text("إعدادات مؤقتة حتى إعادة تحميل الصفحة. لا يتم الاتصال إلا عند طلب تلميح في الدرس.","In memory until reload. Contact only when you request a lesson hint.")}}</p>
      <label>{{a.text("عنوان المزوّد","Provider URL")}}<input #url type="url" dir="ltr" [value]="defaults.router"></label>
      <label>{{a.text("النموذج","Model")}}<input #model dir="ltr" [value]="defaults.model"></label>
      <label>{{a.text("المفتاح","API key")}}<input #key type="password" dir="ltr" maxlength="2048" autocomplete="off" [disabled]="keyless.checked"></label>
      <label><input #keyless type="checkbox" (change)="key.value=''">{{a.text("المزوّد لا يحتاج مفتاحًا","Provider needs no key")}}</label>
      <button (click)="apply(url.value,model.value,key,keyless.checked)">{{a.text("تفعيل لهذه الجلسة","Enable for this session")}}</button>
      <button (click)="clear();key.value='';keyless.checked=false">{{a.text("مسح الإعدادات","Clear settings")}}</button>
      <p role="status">{{notice()}}</p>
      @if(configuration();as config){<p dir="ltr">{{config.model}} · {{config.endpoint}}</p>}
    </details>`,
  styles:[`
    :host{display:block;min-width:0;overflow-wrap:anywhere}
    label,input:not([type=checkbox]){display:block;margin-block:.6rem}
    input,button{padding:.6rem;max-width:100%;box-sizing:border-box;background:var(--app-raised);color:inherit;border:1px solid var(--app-line);border-radius:.6rem;font:inherit}
    summary,button{cursor:pointer;color:var(--app-accent);min-height:44px}
  `]
})
export class ModelPanelComponent {
  readonly a=inject(AppearancePreferencesService);
  readonly defaults=DEFAULT_MODEL;
  readonly configuration=signal(modelConfiguration());
  readonly notice=signal("");
  apply(router:string,model:string,field:HTMLInputElement,keyless:boolean){
    try{
      setModelConfiguration({router,model,key:keyless?"":field.value,keyless});
      this.configuration.set(modelConfiguration());
      this.notice.set(this.a.text("تم التفعيل لهذه الجلسة.","Enabled for this session."));
    }catch{
      setModelConfiguration(null);
      this.configuration.set(null);
      this.notice.set(this.a.text("لم يتم التفعيل. تحقق من العنوان والنموذج والمفتاح.","Not enabled. Check URL, model and key."));
    }finally{field.value="";}
  }
  clear(){
    setModelConfiguration(null);
    this.configuration.set(null);
    this.notice.set(this.a.text("تم مسح الإعدادات.","Settings cleared."));
  }
}
