import { Component, DestroyRef, OnInit, inject, signal } from "@angular/core";
import { takeUntilDestroyed } from "@angular/core/rxjs-interop";
import { RouterLink } from "@angular/router";
import { EMPTY, catchError } from "rxjs";
import { CurriculumDataService } from "../../core/services/curriculum-data.service";
import { CourseSummary } from "../../shared/models/curriculum";

@Component({
  imports: [RouterLink],
  selector: "learnstep-learning-paths-page",
  styleUrl: "./learning-paths-page.component.css",
  templateUrl: "./learning-paths-page.component.html"
})
export class LearningPathsPageComponent implements OnInit {
  private readonly destroyRef = inject(DestroyRef);
  private readonly curriculum = inject(CurriculumDataService);

  readonly courses = signal<readonly CourseSummary[]>([]);
  readonly loading = signal(true);
  readonly loadError = signal(false);

  ngOnInit(): void {
    this.loadCatalog();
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

  formatCount(value: number): string {
    return new Intl.NumberFormat("ar-EG").format(value);
  }
}
