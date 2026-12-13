import { ConfirmationService } from "../../core/services/confirmation.service";
import { SavedFieldDirective } from "../../shared/saved-field.directive";
import { afterNextRender, Injector, Component, computed, inject, input, OnInit, output, signal, viewChildren, ElementRef } from "@angular/core";
import { RouterLink } from "@angular/router";
import { firstValueFrom } from "rxjs";
import { LearnerActivityService } from "../../core/services/learner-activity.service";
import { LearnerGrowthService } from "../../core/services/learner-growth.service";
import { LearnerStorageService } from "../../core/services/learner-storage.service";
import { AppearancePreferencesService } from "../../core/services/appearance-preferences.service";
import { CurriculumDataService } from "../../core/services/curriculum-data.service";
import { LearnerGrowthReadModel, parseLearnerGrowth } from "../../shared/models/learner-growth";
import { editableLesson, missing, SnippetChange, ProjectEdit, requirements, sameProjectValue, Tool } from "../../shared/models/project-tools";
import { cardPhoto, ProjectExport } from "./card";

@Component({
  selector: "learnstep-project-tools",
  imports: [RouterLink, SavedFieldDirective],
  templateUrl: "./project-tools.component.html",
  styleUrls: ["./project.component.css", "./project-tools.component.css"]
})
export class ProjectToolsComponent implements OnInit {
  private readonly confirmation = inject(ConfirmationService);
  private readonly injector = inject(Injector);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly fields = viewChildren(SavedFieldDirective);

  hasChanges() {
    return this.busy() || this.fields().some(field => field.changed());
  }

  readonly profile = input.required<string>();
  readonly ready = input.required<boolean>();
  readonly color = input.required<string>();
  readonly download = output<ProjectExport>();
  readonly a = inject(AppearancePreferencesService);
  private readonly reader = inject(LearnerGrowthService);
  private readonly store = inject(LearnerStorageService);
  private readonly activity = inject(LearnerActivityService);
  private readonly curriculum = inject(CurriculumDataService);
  readonly model = signal<LearnerGrowthReadModel | null>(null);
  readonly editable = editableLesson;
  readonly revisions = computed(() => new Map((this.model()?.projectParts ?? [])
    .filter(part => part.id.startsWith("revision-") && editableLesson(part.id.slice(9)))
    .map(part => [part.id.slice(9), part.code])));
  readonly parts = computed(() => {
    const parts = this.model()?.projectParts ?? [];
    const ids = new Set(parts.map(part => part.id));
    return parts.filter(part => !(part.id.startsWith("revision-") && editableLesson(part.id.slice(9)) && ids.has(part.id.slice(9))));
  });
  readonly edited = signal("");
  readonly snippetStatus = signal("");
  readonly busy = signal(false);
  readonly feedbackTool = signal<Tool | null>(null);
  readonly error = signal("");
  readonly status = signal("");
  readonly message = signal("");
  readonly signup = signal("");
  readonly sum = signal<number | null>(null);
  readonly tools = Object.keys(requirements) as Tool[];
  readonly labels: Record<Tool, [string,string]> = {
    pageSection: ["قسم صفحتي", "Page section"], gallery: ["معرض الصور", "Gallery"],
    todos: ["المهام", "Tasks"], note: ["ملاحظاتي", "Notes"], style: ["لون البطاقة", "Card color"],
    calculator: ["آلة حاسبة", "Calculator"], signup: ["نموذج تسجيل", "Sign-up form"],
    message: ["بطاقة نتيجة", "Output panel"]
  };
  readonly links = signal<Record<string, {title: string; route: string[]}>>({});
  private snapshot: Record<string, unknown> = {};

  ngOnInit() {
    this.load();
    if (!this.model()) return;
    const needed = new Set(this.tools.flatMap(tool => this.remaining(tool)));
    for (const track of ["html", "css", "js"] as const) {
      if ([...needed].some(id => id.startsWith(track + ":"))) {
        void firstValueFrom(this.curriculum.loadCourse(track)).then(course => {
          const links = {...this.links()};
          for (const lesson of course.lessons) {
            if (lesson.legacyId && needed.has(lesson.legacyId)) {
              links[lesson.legacyId] = {title: lesson.title, route: ["/learning-paths", track, lesson.id]};
            }
          }
          this.links.set(links);
        }).catch(() => this.error.set(this.a.text("تعذّر تحميل روابط الدروس.", "Lesson links unavailable.")));
      }
    }
  }

  private load(changed?: ProjectEdit["key"]) {
    const active = this.store.activeProfile();
    const result = this.reader.read(this.profile());
    const parsed = result.ok ? parseLearnerGrowth(result.value?.raw ?? {}) : null;
    if (!active.ok || active.value.profile.id !== this.profile() || !parsed?.ok) {
      this.feedbackTool.set(null);
      this.model.set(null);
      this.error.set(this.a.text("تعذّر فتح المشروع. راجع ملف المتعلّم.", "Cannot open this project. Check your profile."));
      return;
    }
    const raw = (parsed.value.raw["projectData"] ?? {}) as Record<string,unknown>;
    if (changed) {
      // Keep other form values and their original conflict checks until the user reloads.
      this.snapshot[changed] = raw[changed];
      const updated = parseLearnerGrowth({...parsed.value.raw, projectData: this.snapshot});
      if (updated.ok) this.model.set(updated.value);
    } else {
      this.snapshot = {...raw};
      this.model.set(parsed.value);
    }
  }

  remaining(tool: Tool) { return missing(this.model()!.raw, tool); }

  async save(edit: ProjectEdit, clear?: HTMLInputElement) {
    if (this.busy()) return;
    if ("remove" in edit) {
      const data = this.model()?.projectData;
      const photo = edit.key === "gallery";
      const label = photo ? data?.gallery[edit.remove]?.caption : data?.todos[edit.remove];
      if (label === undefined || !await this.confirmation.ask(
        photo ? this.a.text("حذف الصورة من المعرض؟", "Remove this photo?") : this.a.text("حذف المهمة؟", "Remove this task?"),
        label, this.a.text("حذف", "Remove"))) return;
    }
    this.feedbackTool.set(edit.key);
    this.busy.set(true);
    this.error.set("");
    this.status.set("");
    try {
      const result = await this.activity.editProject(this.profile(), this.snapshot[edit.key], edit);
      if (result !== "saved") {
        this.error.set(this.a.text("لم يتم الحفظ. راجع الحقول والملف النشط ومساحة التخزين أو تغييرات تبويب آخر.",
          "Save failed. Check fields, active profile, storage or changes in another tab."));
        return;
      }
      if (clear) clear.value = "";
      this.load(edit.key);
      if (this.model()) this.status.set(this.a.text("تم حفظ التعديل على الجهاز.", "Saved on this device."));
    } finally {
      this.busy.set(false);
      if ("remove" in edit) afterNextRender(() =>
        this.host.nativeElement.querySelector<HTMLElement>('[data-tool="' + edit.key + '"] summary')?.focus(), {injector: this.injector});
    }
  }

  async addPhoto(file: HTMLInputElement, caption: HTMLInputElement, alt: HTMLInputElement) {
    const photo = file.files?.[0];
    if (this.busy() || !photo || !caption.value.trim() || !alt.value.trim()) return;
    this.feedbackTool.set("gallery");
    this.busy.set(true);
    this.status.set("");
    let src: string;
    try { src = await cardPhoto(photo, true); }
    catch {
      this.error.set(this.a.text("اختار صورة أصغر بصيغة JPG أو PNG أو WebP.", "Choose a smaller JPEG, PNG or WebP."));
      return;
    } finally { this.busy.set(false); }
    await this.save({key: "gallery", photo: {id: "gallery-" + Date.now(), src, caption: caption.value, alt: alt.value}}, file);
    if (!this.error()) caption.value = alt.value = "";
  }

  async updateSnippet(change: SnippetChange) {
    if (this.busy()) return;
    if (change.next === null && !await this.confirmation.ask(
      this.a.text("استعادة الكود الأصلي؟", "Restore original code?"),
      this.a.text("ستُحذف نسخة المشروع وتعديلات هذا المقطع فقط.", "This removes the project copy and edits for this snippet only."),
      this.a.text("استعادة الأصل", "Restore original"))) return;
    this.busy.set(true);
    this.edited.set(change.id);
    this.snippetStatus.set("");
    try {
      const result = await this.activity.saveSnippet(this.profile(), change);
      if (result !== "saved") {
        this.snippetStatus.set(this.a.text("تعذّر الحفظ. راجع حد الأجزاء ومساحة التخزين وأي تعديل آخر.",
          "Save failed. Check the part limit, storage and other changes."));
        return;
      }
      const saved = this.reader.read(this.profile());
      const model = this.model();
      if (saved.ok && saved.value && model) {
        this.model.set({...model, projectParts: saved.value.projectParts});
        this.snippetStatus.set(change.next === null ? this.a.text("تمت استعادة الأصل.", "Original restored.")
          : this.a.text("حُفظت نسخة المشروع.", "Project copy saved."));
      } else this.snippetStatus.set(this.a.text("أعد فتح الصفحة لعرض النسخة المحفوظة.", "Reopen the page to see your saved copy."));
    } finally { this.busy.set(false); }
  }

  exportProject(personal: boolean, archive = false) {
    this.feedbackTool.set(null);
    this.status.set("");
    this.error.set("");
    const active = this.store.activeProfile();
    const current = this.reader.read(this.profile());
    const model = this.model();
    if (!model || !current.ok || !active.ok || active.value.profile.id !== this.profile() ||
        (archive && !sameProjectValue(current.value?.projectParts ?? [], model.projectParts)) ||
        !sameProjectValue(current.value?.raw["projectData"], model.raw["projectData"])) {
      this.error.set(this.a.text("تغيّر المشروع أو الملف. أعد فتح الصفحة.", "Project or profile changed. Reopen this page."));
      return;
    }
    const data = model.projectData;
    const tools = this.tools.filter(tool => !missing(current.value?.raw ?? {}, tool).length);
    this.download.emit({personal, tools, snippets: archive ? this.parts().map(part => ({...part, code: this.revisions().get(part.id) ?? part.code})) : undefined, data: {...data, pageSection: model.raw["projectData"] &&
      Object.hasOwn(model.raw["projectData"] as object, "pageSection") ? data.pageSection : {title:"", description:""}}});
  }
}
