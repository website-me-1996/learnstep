import { GrowthComponent } from "./growth.component";
import {CloudTutorPanelComponent} from "./cloud-tutor-panel.component";
import { LocalTutorService, trustedWeeklyPlan } from "../../core/services/local-tutor.service";
import { LearnerStorageService } from "../../core/services/learner-storage.service";
import { DestroyRef, HostListener } from "@angular/core";
import { WeeklyPlanOption } from "../../shared/models/learner-progress";
import { Component, OnInit, inject, signal } from "@angular/core";
import { RouterLink } from "@angular/router";
import { AppearancePreferencesService } from "../../core/services/appearance-preferences.service";
import { LearnerProgressService } from "../../core/services/learner-progress.service";
import {
  LearnerProgressResult,
  LearnerProgressSnapshot,
  WeeklyActivityDay
} from "../../shared/models/learner-progress";
import { learnerProgressErrorText } from "../../shared/utils/learner-progress-error";

@Component({
  imports: [RouterLink,GrowthComponent,CloudTutorPanelComponent],
  selector: "learnstep-progress-page",
  styleUrl: "./progress-page.component.css",
  templateUrl: "./progress-page.component.html"
})
export class ProgressPageComponent implements OnInit {
  readonly tutor = inject(LocalTutorService);
  private readonly reader = inject(LearnerStorageService);
  private readonly ref = inject(DestroyRef);
  readonly thinking = signal(false);
  readonly recommendation = signal<WeeklyPlanOption | null>(null);
  readonly fallback = signal(false);
  readonly trustedPlan = (summary:NonNullable<LearnerProgressSnapshot["weeklyCoaching"]>) => trustedWeeklyPlan(summary);

  async askTutor() {
    const data = this.snapshot();
    if (!data?.weeklyCoaching || this.thinking()) return;
    const current = () => {
      const active = this.reader.activeProfile();
      return !this.ref.destroyed && this.snapshot()===data && active.ok && active.value.profile.id === data.profile.id;
    };
    this.thinking.set(true);
    this.recommendation.set(null);
    this.fallback.set(false);
    try {
      const plan = await this.tutor.choose(data.weeklyCoaching, current);
      if (current()) this.recommendation.set(plan);
      if(current())this.fallback.set(!plan);
    } catch { if(current())this.fallback.set(true); }
    finally { if(!this.ref.destroyed)this.thinking.set(false); }
  }
  readonly appearance = inject(AppearancePreferencesService);
  private readonly progress = inject(LearnerProgressService);
  readonly snapshot = signal<LearnerProgressSnapshot | null>(null);
  readonly error = signal<Extract<LearnerProgressResult, { ok: false }>["error"] | null>(null);

  ngOnInit(): void { this.refresh(); }

  @HostListener("window:steplearn:progress-imported")
  @HostListener("window:steplearn:progress-saved")
  @HostListener("window:storage")
  refresh(): void {
    this.recommendation.set(null);
    this.fallback.set(false);
    const result = this.progress.snapshot();
    this.snapshot.set(result.ok ? result.value : null);
    this.error.set(result.ok ? null : result.error);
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
    return learnerProgressErrorText(this.appearance, this.error());
  }
}
