import { Component, DestroyRef, inject, signal } from "@angular/core";
import { AppearancePreferencesService } from "../../core/services/appearance-preferences.service";
import { LinkedProgressService } from "./linked-progress.service";

@Component({
  selector:"learnstep-sync-panel",
  providers:[LinkedProgressService],
  templateUrl:"./sync-panel.component.html",
  styles:[`
    :host { display:block; min-width:0; line-height:1.7 }
    h2 { font-size:1.1rem; margin:0 }
    input,button { font:inherit; color:inherit; padding:.55rem .8rem; min-height:44px;
      background:var(--app-surface); border:1px solid var(--app-line); border-radius:.65rem }
    input { display:block; width:100%; box-sizing:border-box; font-family:monospace }
    button { cursor:pointer; margin-block:.4rem; margin-inline-end:.45rem; color:var(--app-accent) }
    button:disabled { opacity:.6; cursor:wait }
    p { overflow-wrap:anywhere }
  `]
})
export class SyncPanelComponent {
  readonly a=inject(AppearancePreferencesService);
  readonly service=inject(LinkedProgressService);
  private readonly ref=inject(DestroyRef);
  readonly code=signal<string|null>(null);
  readonly time=signal<number|null>(null);
  readonly visible=signal(false);
  readonly busy=signal(false);
  readonly warning=signal("");
  readonly notice=signal("");
  readonly blocked=signal(false);

  constructor(){ this.refresh(); }

  refresh(){
    try {
      const link=this.service.link();
      this.code.set(link.code);
      this.time.set(link.time);
    } catch {
      this.code.set(null);
      this.blocked.set(true);
      this.warning.set(this.a.text("تعذّر قراءة بيانات الربط. راجع الملف والتخزين.","Cannot read link. Check profile and storage."));
    }
  }

  lastSync(time:number){
    return new Intl.DateTimeFormat(this.a.locale()==="en"?"en-US":"ar-EG",{dateStyle:"short",timeStyle:"short"}).format(time);
  }

  async run(mode:"create"|"join"|"now",input=""){
    if(this.busy() || this.blocked()) return;
    this.busy.set(true);
    this.warning.set("");
    this.notice.set("");
    this.visible.set(false);
    try {
      const link=await this.service.sync(mode,mode==="now"?this.code()??"":input,()=>!this.ref.destroyed);
      this.code.set(link.code);
      this.time.set(link.time);
      this.a.refreshStars();
      this.notice.set(this.a.text("تمت مزامنة التقدم.","Progress synced."));
    } catch(error){
      const cause=error instanceof Error ? error.message : "";
      const messages: Record<string,[string,string]>={
        code:["تأكد من نسخ الرمز كاملًا.","Check the complete link code."],
        code_not_found:["الرمز غير موجود. راجع الجهاز المرتبط.","Code not found. Check the linked device."],
        changed:["تغيّر السجل أثناء المزامنة. أعد فتح الإعدادات وحاول مجددًا.","Record changed. Reopen settings and retry."],
        limit:["حجم السجل أكبر من الحد المتاح.","Record exceeds the sync limit."],
        device_storage:["تعذّر إتمام الحفظ. راجع مساحة الجهاز والملف النشط ثم أعد المزامنة.","Check device storage and profile, then retry sync."]
      };
      this.warning.set(this.a.text(...(messages[cause]??["لم تكتمل المزامنة. راجع الاتصال والتخزين ثم حاول مجددًا.","Sync incomplete. Check network and storage, then retry."])));
      this.refresh();
    } finally {this.busy.set(false);}
  }

  async copy(field:HTMLInputElement){
    try {
      if(this.service.link().code!==field.value) throw new Error("changed");
      await navigator.clipboard.writeText(field.value);
      this.notice.set(this.a.text("تم نسخ الرمز.","Code copied."));
    } catch {
      field.focus();
      field.select();
      this.notice.set(this.a.text("انسخ الرمز المحدد يدويًا.","Copy the selected code manually."));
    }
  }

  unlink(){
    try{
      this.service.unlink(this.code()??"");
      this.visible.set(false);
      this.warning.set("");
      this.notice.set(this.a.text("تم فصل الجهاز. تقدمك المحلي محفوظ.","Device unlinked. Local progress retained."));
    } catch {
      this.warning.set(this.a.text("تعذر فصل الجهاز.","Could not unlink device."));
    }
    this.refresh();
  }
}
