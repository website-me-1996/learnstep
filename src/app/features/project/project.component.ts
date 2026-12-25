import { ConfirmationService } from "../../core/services/confirmation.service";
import { Component, HostListener, inject, signal, viewChild } from "@angular/core";
import { RouterLink } from "@angular/router";
import { AppearancePreferencesService } from "../../core/services/appearance-preferences.service";
import { LearnerStorageService, LEARNER_STORAGE } from "../../core/services/learner-storage.service";
import { ProjectToolsComponent } from "./project-tools.component";
import { SavedProjectDataComponent } from "../home/components/saved-project-data.component";
import { ProjectExport,projectArchive,cardPhoto,colors,openCard,complete,exportCard } from "./card";

@Component({
  imports:[RouterLink,ProjectToolsComponent,SavedProjectDataComponent],
  templateUrl:"./project.component.html",styleUrl:"./project.component.css"
})
export class ProjectComponent {
  readonly a=inject(AppearancePreferencesService);
  private readonly reader=inject(LearnerStorageService);
  private readonly storage=inject(LEARNER_STORAGE) as Storage|null;
  readonly active=this.reader.activeProfile();
  readonly colors=colors;
  readonly choices=["forest","ocean","plum","sunset"] as const;
  readonly labels={forest:["أخضر","Green"],ocean:["أزرق","Blue"],plum:["بنفسجي","Purple"],sunset:["برتقالي","Orange"]} as const;
  readonly card=signal(openCard(null));
  readonly error=signal("");
  readonly notice=signal("");
  readonly blocked=signal(false);
  private readonly confirmation = inject(ConfirmationService);
  private readonly tools = viewChild(ProjectToolsComponent);
  private saved = this.card();

  hasChanges() {
    const card = this.card();
    return this.processing() || this.tools()?.hasChanges() ||
      (["name","role","about","color","image"] as const).some(key => card[key] !== this.saved[key]);
  }

  @HostListener("window:beforeunload", ["$event"])
  protectReload(event: BeforeUnloadEvent) {
    if (this.hasChanges()) {
      event.preventDefault();
      event.returnValue = true;
    }
  }

  canLeave() {
    if (!this.hasChanges()) return true;
    return this.confirmation.ask(
      this.a.text("تغادر المشروع من غير حفظ؟", "Leave without saving?"),
      this.a.text("هتفقد التعديلات غير المحفوظة. اختار إلغاء عشان ترجع وتحفظها.", "Unsaved edits will be lost. Cancel to return and save them."),
      this.a.text("مغادرة دون حفظ", "Leave without saving"));
  }

  private prior:string|null=null;

  constructor(){
    try {
      if(!this.active.ok || !this.storage) throw new Error();
      this.prior=this.storage.getItem(this.active.value.keys.profile);
      this.saved = openCard(this.prior);
      this.card.set(this.saved);
    } catch {
      this.blocked.set(true);
      this.error.set(this.a.text("تعذّر فتح البطاقة. لم نغيّر بياناتها.","Could not open the card. Stored data is unchanged."));
    }
  }
  readonly processing = signal(false);

  async choosePhoto(input: HTMLInputElement) {
    const file = input.files?.[0];
    if (!file || this.processing()) return;
    input.value = "";
    this.processing.set(true);
    try {
      this.edit("image", await cardPhoto(file));
    } catch {
      this.error.set(this.a.text("تعذّر فتح الصورة. اختار JPG أو PNG أو WebP بحد أقصى ٨ ميجابايت.", "Choose a valid JPG, PNG or WebP up to 8 MB."));
    } finally {
      this.processing.set(false);
    }
  }

  edit(field:"name"|"role"|"about"|"color"|"image",value:string){
    this.error.set("");
    this.card.update(card=>({...card,[field]:value}));
    this.notice.set(this.a.text("تغييرات لم تُحفظ بعد","Unsaved changes"));
  }
  save(finish=false){
    if(this.blocked() || this.processing()) return;
    this.notice.set("");
    if(finish && !complete(this.card())){
      this.error.set(this.a.text("أكمل الاسم والمجال والنبذة أولًا.","Complete the name, field and bio first."));
      return;
    }
    try{
      const current=this.reader.activeProfile();
      if(!this.active.ok || !current.ok || current.value.profile.id!==this.active.value.profile.id ||
        !this.storage || this.storage.getItem(current.value.keys.profile)!==this.prior) throw new Error();
      const card=this.card();
      const next=openCard(JSON.stringify({...card,completed:complete(card)&&(finish||card.completed),
        step:finish?3:card.step}));
      const serialized=JSON.stringify(next);
      this.storage.setItem(current.value.keys.profile,serialized);
      this.prior=serialized;
      this.saved = next;
      this.card.set(next);
      this.error.set("");
      this.notice.set(this.a.text("حُفظت البطاقة على الجهاز","Card saved locally"));
    } catch {
      this.error.set(this.a.text("تعذّر الحفظ. راجع الملف النشط أو التغييرات في تبويب آخر أو مساحة التخزين.","Save failed. Check profile, other tabs and device storage."));
    }
  }
  readonly exporting = signal(false);
  readonly exportError = signal("");

  async download(project?: ProjectExport) {
    if (this.exporting() || !this.card().completed || !complete(this.card())) return;
    this.exporting.set(true);
    this.exportError.set("");
    try {
      const html = exportCard(this.card(), this.a.locale() === "en", project);
      const blob = project?.snippets
        ? await (await projectArchive(html, project.snippets)).generateAsync({type: "blob"})
        : new Blob([html], {type: "text/html;charset=utf-8"});
      const current = this.reader.activeProfile();
      if (!current.ok || !this.active.ok || current.value.profile.id !== this.active.value.profile.id ||
          !this.storage || this.storage.getItem(current.value.keys.profile) !== this.prior) {
        throw new Error("Stale profile");
      }
      const link = document.createElement("a");
      const url = URL.createObjectURL(blob);
      link.href = url;
      link.download = project?.snippets ? "learn-step-project.zip" : project ? "learn-step-project.html" : "learn-step-card.html";
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 30000);
    } catch {
      this.exportError.set(this.a.text("تعذّر التنزيل. راجع الملف النشط وحاول مرة أخرى.", "Download failed. Check the active profile and try again."));
    } finally {
      this.exporting.set(false);
    }
  }
}
