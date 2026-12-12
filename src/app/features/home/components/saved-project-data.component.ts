import { Component, OnInit, inject, signal } from "@angular/core";
import { AppearancePreferencesService } from "../../../core/services/appearance-preferences.service";
import { LearnerGrowthReadResult, LearnerGrowthService } from "../../../core/services/learner-growth.service";
import { LearnerGrowthProjectPart, LearnerGrowthReadModel } from "../../../shared/models/learner-growth";

@Component({
  selector: "learnstep-saved-project-data",
  styleUrl: "./saved-project-data.component.css",
  templateUrl: "./saved-project-data.component.html"
})
export class SavedProjectDataComponent implements OnInit {
  private readonly growthReader = inject(LearnerGrowthService);
  readonly appearance = inject(AppearancePreferencesService);

  readonly growth = signal<LearnerGrowthReadModel | null>(null);
  readonly loading = signal(true);
  readonly error = signal<Extract<LearnerGrowthReadResult, { ok: false }>["error"] | null>(null);

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.loading.set(true);
    const result = this.growthReader.read();
    if (result.ok) {
      this.growth.set(result.value);
      this.error.set(null);
    } else {
      this.growth.set(null);
      this.error.set(result.error);
    }
    this.loading.set(false);
  }

  hasSavedProjectData(): boolean {
    const model = this.growth();
    const data = model?.projectData;
    return !!data && (
      model.projectParts.length > 0 ||
      data.todos.length > 0 ||
      data.note.length > 0 ||
      data.gallery.length > 0 ||
      data.pageSection.title !== "ما أتعلمه الآن" ||
      data.pageSection.description !== "أبني صفحة شخصية خطوة خطوة."
    );
  }

  recentProjectParts(): readonly LearnerGrowthProjectPart[] {
    return [...(this.growth()?.projectParts ?? [])].slice(-6).reverse();
  }

  projectCourseLabel(course: LearnerGrowthProjectPart["course"]): string {
    const labels: Record<LearnerGrowthProjectPart["course"], [string, string]> = {
      html: ["HTML", "HTML"],
      css: ["CSS", "CSS"],
      js: ["JavaScript", "JavaScript"],
      database: ["قواعد البيانات", "SQL"],
      "": ["مشروع عام", "General project"]
    };
    const [arabic, english] = labels[course];
    return this.appearance.text(arabic, english);
  }

  errorCopy(): string {
    const value = this.error();
    const messages: Record<Extract<LearnerGrowthReadResult, { ok: false }>["error"], [string, string]> = {
      "storage-unavailable": ["تخزين المتصفح غير متاح؛ تعذر قراءة بيانات المشروع.", "Browser storage is unavailable; saved project data could not be read."],
      "invalid-json": ["بيانات المشروع المحفوظة تالفة ولا يمكن تحليلها.", "Saved project data is malformed and could not be parsed."],
      "invalid-registry": ["قائمة ملفات المتعلمين غير صالحة.", "The learner profile registry is invalid."],
      "invalid-record": ["سجل بيانات المشروع غير صالح.", "The saved project record is invalid."],
      "unknown-profile": ["ملف المتعلم النشط غير موجود في القائمة المحفوظة.", "The active learner profile is not in the saved registry."]
    };
    return value
      ? this.appearance.text(messages[value][0], messages[value][1])
      : this.appearance.text("تعذر قراءة بيانات المشروع المحفوظة.", "Saved project data could not be read.");
  }
}
