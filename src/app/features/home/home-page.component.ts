import { Component, DestroyRef, OnInit, inject, signal } from "@angular/core";
import { RouterLink } from "@angular/router";
import { EMPTY, catchError } from "rxjs";
import { takeUntilDestroyed } from "@angular/core/rxjs-interop";
import { AppearancePreferencesService } from "../../core/services/appearance-preferences.service";
import { CurriculumDataService } from "../../core/services/curriculum-data.service";
import { LearnerProgressService } from "../../core/services/learner-progress.service";
import { CourseCatalogEntry } from "../../shared/models/curriculum";
import { LearnerProgressResult, LearnerProgressSnapshot } from "../../shared/models/learner-progress";
import { learnerProgressErrorText } from "../../shared/utils/learner-progress-error";

@Component({
  imports: [RouterLink],
  selector: "learnstep-home-page",
  styleUrl: "./home-page.component.css",
  templateUrl: "./home-page.component.html"
})
export class HomePageComponent implements OnInit {
  private readonly destroyRef = inject(DestroyRef);
  private readonly curriculum = inject(CurriculumDataService);
  private readonly progressReader = inject(LearnerProgressService);
  readonly appearance = inject(AppearancePreferencesService);

  readonly courses = signal<readonly CourseCatalogEntry[]>([]);
  readonly progress = signal<LearnerProgressSnapshot | null>(null);
  readonly loading = signal(true);
  readonly loadError = signal(false);
  readonly progressError = signal<Extract<LearnerProgressResult, { ok: false }>["error"] | null>(null);

  ngOnInit(): void {
    this.loadCatalog();
    this.loadProgress();
  }

  loadCatalog(): void {
    this.loading.set(true);
    this.loadError.set(false);
    this.curriculum.loadCatalog().pipe(
      takeUntilDestroyed(this.destroyRef),
      catchError(() => {
        this.loading.set(false);
        this.loadError.set(true);
        return EMPTY;
      })
    ).subscribe(courses => {
      this.courses.set(courses);
      this.loading.set(false);
    });
  }

  loadProgress(): void {
    const result = this.progressReader.snapshot();
    if (result.ok) {
      this.progress.set(result.value);
      this.progressError.set(null);
    } else {
      this.progress.set(null);
      this.progressError.set(result.error);
    }
  }

  formatCount(value: number | null): string {
    if (value === null) return this.appearance.text("غير متاح", "Unavailable");
    return new Intl.NumberFormat(this.appearance.locale() === "en" ? "en-US" : "ar-EG").format(value);
  }

  totalLessons(): number {
    return this.courses().reduce((total, course) => total + course.totalLessons, 0);
  }

  courseTitle(course: CourseCatalogEntry): string {
    return this.appearance.locale() === "en" ? course.titleEn : course.title;
  }

  courseDescription(course: CourseCatalogEntry): string {
    return this.appearance.locale() === "en" ? course.descriptionEn : course.description;
  }

  progressErrorCopy(): string {
    return learnerProgressErrorText(this.appearance, this.progressError());
  }
}
