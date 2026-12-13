import { Component, inject, input, OnInit, output, signal } from "@angular/core";
import { RouterLink } from "@angular/router";
import { firstValueFrom } from "rxjs";
import { LearnerActivityService } from "../../core/services/learner-activity.service";
import { LearnerGrowthService } from "../../core/services/learner-growth.service";
import { LearnerStorageService } from "../../core/services/learner-storage.service";
import { AppearancePreferencesService } from "../../core/services/appearance-preferences.service";
import { CurriculumDataService } from "../../core/services/curriculum-data.service";
import { LearnerGrowthReadModel, parseLearnerGrowth } from "../../shared/models/learner-growth";
import { missing, ProjectEdit, requirements, sameProjectValue, Tool } from "../../shared/models/project-tools";
import { cardPhoto, ProjectExport } from "./card";

@Component({
  selector: "learnstep-project-tools",
  imports: [RouterLink],
  templateUrl: "./project-tools.component.html",
  styleUrls: ["./project.component.css", "./project-tools.component.css"]
})
export class ProjectToolsComponent implements OnInit {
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
    } finally { this.busy.set(false); }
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
    this.download.emit({personal, snippets: archive ? model.projectParts : undefined, data: {...data, pageSection: model.raw["projectData"] &&
      Object.hasOwn(model.raw["projectData"] as object, "pageSection") ? data.pageSection : {title:"", description:""}}});
  }
}
