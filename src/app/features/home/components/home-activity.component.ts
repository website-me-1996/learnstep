import { previewDocument } from "../../lessons/web/web-preview";
import type {LearnerCuriosityIdea} from "../../../shared/models/learner-growth";
import { ConfirmationService } from "../../../core/services/confirmation.service";
import { LearningFeedbackService } from "../../../core/services/learning-feedback.service";
import { Component, inject, input, output, signal } from "@angular/core";
import { AppearancePreferencesService } from "../../../core/services/appearance-preferences.service";
import { LearnerActivityService, ActivityResult, Topic, colors, isTodo, localDay } from "../../../core/services/learner-activity.service";
import { LearnerGrowthService } from "../../../core/services/learner-growth.service";
import { LearnerStorageService } from "../../../core/services/learner-storage.service";

@Component({
  selector: "learnstep-home-activity",
  templateUrl: "./home-activity.component.html",
  styleUrl: "./home-activity.component.css"
})
export class HomeActivityComponent {
  private readonly confirmation = inject(ConfirmationService);
  readonly topic = input.required<Topic>();
  readonly changed = output<void>();
  readonly a = inject(AppearancePreferencesService);
  private readonly reader = inject(LearnerStorageService);
  private readonly growth = inject(LearnerGrowthService);
  private readonly actions = inject(LearnerActivityService);
  private readonly feedback = inject(LearningFeedbackService);
  private readonly active = this.reader.activeProfile();
  private readonly profile = this.active.ok ? this.active.value.profile.id : "";
  readonly data = signal(this.growth.read(this.profile));
  readonly card = this.reader.read("profile", this.profile);
  readonly day = localDay();
  readonly busy = signal(false);
  readonly message = signal("");
  readonly choices = colors.filter(c => c !== this.currentColor());
  readonly names = { forest: "أخضر", ocean: "أزرق", plum: "بنفسجي", sunset: "برتقالي" };
  readonly swatches = { forest: "#286b56", ocean: "#35658f", plum: "#79527e", sunset: "#a65d32" };

  previewIdea(item:LearnerCuriosityIdea,code:string,frame:HTMLIFrameElement){
    if(code.length<=2000) frame.srcdoc=previewDocument(item.course,code,this.a.locale()==="en");
  }
  async saveIdea(item:LearnerCuriosityIdea,code:string){
    if(this.busy()) return;
    this.busy.set(true);
    const result=await this.actions.saveIdeaCode(this.profile,item.id,item.starterCode,code);
    this.busy.set(false);
    if(result==="saved") this.data.set(this.growth.read(this.profile));
    this.message.set(result==="saved"?this.a.text("حُفظت التجربة.","Experiment saved."):
      this.a.text("تعذر الحفظ. انسخ التعديلات وراجع الملف.","Save failed. Copy your edits and check your profile."));
  }

  private currentColor() {
    const card = this.card.ok ? this.card.value : null;
    return card && typeof card === "object" && "color" in card ? card.color : "forest";
  }

  prompt(): string {
    const t = this.topic();
    const pick = (ar: string[], en: string[]) => {
      const i = Math.abs(Math.floor(Date.parse(this.day + "T00:00:00Z") / 86400000)) % 3;
      return this.a.text(ar[i], en[i]);
    };
    if (t.track === "css") return this.a.text("اختار لونًا جديدًا لبطاقة مشروعك", "Choose a new project card color");
    if (isTodo(t)) return pick(["أضف مهمة لمشروعك","اكتب خطوة تقرّبك من إنهائه","سجّل تحسينًا للتجربة"],["Add a project task","Plan one step towards completion","List one improvement"]);
    if (t.track === "js") return pick(["اكتب رسالة ترحيب","اكتب رسالة تأكيد الحفظ","اكتب ردًا على ضغطة زر"],["Write a welcome message","Confirm a save","Respond to a button click"]);
    if (/Image|صور/i.test(t.title)) return pick(["صف صورة","اكتب نصًا بديلًا","أضف تعليقًا لصورة"],["Describe an image","Write alt text","Caption a photo"]);
    if (/Forms|Input|نموذج|إدخال/i.test(t.title)) return pick(["اكتب تسمية حقل","وضّح صيغة الإدخال","اكتب نص زر الإرسال"],["Label a field","Explain the input format","Label a submit button"]);
    if (/Link|URL|Path|روابط/i.test(t.title)) return pick(["اكتب نص رابط","سمّ وجهة الرابط","اكتب دعوة لزيارة قسم"],["Write link text","Name a destination","Invite visitors to a section"]);
    if (t.track === "html") return pick(["اكتب عنوان قسم","عرّف بصفحتك في جملة","اكتب نص زر"],["Name a section","Introduce your page","Write a button label"]);
    return this.a.text("اكتب تطبيقًا واحدًا للفكرة في مشروعك", "Describe one use for this idea in your project");
  }

  async submit(action: "daily" | "add" | "tried" | "remove", value: string, field?: HTMLInputElement) {
    if (this.busy() || !value.trim()) return;
    if (action === "remove" && !await this.confirmation.ask(
      this.a.text("حذف الفكرة؟", "Remove idea?"),
      this.a.text("ستُحذف الفكرة من قائمتك المحفوظة.", "This removes the idea from your saved list."),
      this.a.text("حذف", "Remove"))) return;
    this.busy.set(true);
    const topic = this.topic();
    const english = this.a.locale() === "en";
    const label = topic.track === "css"
      ? this.a.text("لون البطاقة", "Card color") + " · " + (english ? value : this.names[value as keyof typeof this.names])
      : this.prompt();
    const result = action === "daily"
      ? await this.actions.finish(this.profile, this.day, topic, value, label, english)
      : await this.actions.idea(this.profile, action === "add" ? { add: value, topic } : { id: value, mode: action });
    this.busy.set(false);
    const feedback: Record<ActivityResult,string> = {
      saved: this.a.text("تم الحفظ على هذا الجهاز", "Saved on this device"),
      duplicate: this.a.text("محفوظ بالفعل", "Already saved"),
      stale: this.a.text("تغيّر الملف النشط. أعد فتح الصفحة.", "Profile changed. Reload the page."),
      failed: this.a.text("تعذّر الحفظ. راجع التخزين وأعد فتح الصفحة.", "Save failed. Check storage and reload."),
      partial: this.a.text("لم يكتمل الحفظ. راجع بيانات المشروع قبل المحاولة.", "Partial save. Check your project before retrying.")
    };
    this.message.set(feedback[result]);
    if (result === "saved" || result === "duplicate") {
      if (field && field.value === value) field.value = "";
      this.data.set(this.growth.read(this.profile));
      if (result === "saved" && action === "daily") void this.feedback.chime();
      this.changed.emit();
    }
  }
}
