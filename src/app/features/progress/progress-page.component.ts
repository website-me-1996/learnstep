import { Component, OnInit, inject, signal } from "@angular/core";
import { RouterLink } from "@angular/router";
import { AppearancePreferencesService } from "../../core/services/appearance-preferences.service";
import { LearnerProgressService } from "../../core/services/learner-progress.service";
import {
  LearnerProgressResult,
  LearnerProgressSnapshot,
  WeeklyActivityDay
} from "../../shared/models/learner-progress";

@Component({
  imports: [RouterLink],
  selector: "learnstep-progress-page",
  styleUrl: "./progress-page.component.css",
  templateUrl: "./progress-page.component.html"
})
export class ProgressPageComponent implements OnInit {
  readonly appearance = inject(AppearancePreferencesService);
  private readonly progress = inject(LearnerProgressService);
  readonly snapshot = signal<LearnerProgressSnapshot | null>(null);
  readonly error = signal<Extract<LearnerProgressResult, { ok: false }>["error"] | null>(null);

  ngOnInit(): void {
    const result = this.progress.snapshot();
    if (result.ok) this.snapshot.set(result.value);
    else this.error.set(result.error);
  }

  formatCount(value: number | null): string {
    if (value === null) return this.appearance.text("غير متاح", "Unavailable");
    return new Intl.NumberFormat(this.appearance.locale() === "en" ? "en-US" : "ar-EG").format(value);
  }

  formatDay(day: WeeklyActivityDay): string {
    return new Intl.DateTimeFormat(this.appearance.locale() === "en" ? "en-US" : "ar-EG", {
      weekday: "short"
    }).format(day.at);
  }

  activityMax(data: LearnerProgressSnapshot): number {
    return Math.max(1, ...data.weeklyActivity.map(day => day.attempts));
  }

  unavailableCopy(): string {
    const sources = this.snapshot()?.unavailableSources ?? [];
    const labels = sources.map(source => source === "stars"
      ? this.appearance.text("سجل النجوم", "star ledger")
      : this.appearance.text("سجل المحاولات الأسبوعية", "weekly attempts"));
    return this.appearance.text(
      `تعذرت قراءة ${labels.join(" و")}. بقية الأرقام مأخوذة من السجلات المحلية المتاحة.`,
      `Could not read ${labels.join(" and ")}. The remaining figures use available local records.`
    );
  }

  errorCopy(): string {
    switch (this.error()) {
      case "storage-unavailable":
        return this.appearance.text("تخزين المتصفح غير متاح؛ لم نتمكن من قراءة تقدمك.", "Browser storage is unavailable, so progress could not be read.");
      case "invalid-json":
      case "invalid-progress-state":
        return this.appearance.text("تعذر تحليل سجل التقدم؛ لم نعرض أرقامًا بديلة.", "The saved progress record could not be parsed; no replacement figures were shown.");
      case "invalid-registry":
        return this.appearance.text("قائمة ملفات المتعلمين غير صالحة؛ لم نغيّرها.", "The learner profile registry is invalid; it was not changed.");
      case "unknown-profile":
        return this.appearance.text("ملف المتعلم النشط غير موجود في القائمة المحفوظة.", "The active learner profile is not in the saved registry.");
      default:
        return this.appearance.text("تعذر قراءة تقدم المتعلم.", "Learner progress could not be read.");
    }
  }
}
