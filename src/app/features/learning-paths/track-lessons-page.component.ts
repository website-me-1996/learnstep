import { Component, DestroyRef, OnInit, inject, signal } from "@angular/core";
import { takeUntilDestroyed } from "@angular/core/rxjs-interop";
import { ActivatedRoute, RouterLink } from "@angular/router";
import { EMPTY, catchError, distinctUntilChanged, map, switchMap, tap } from "rxjs";
import { CurriculumDataService } from "../../core/services/curriculum-data.service";
import { CourseDocument } from "../../shared/models/curriculum";

@Component({
  imports: [RouterLink],
  selector: "learnstep-track-lessons-page",
  styleUrl: "./track-lessons-page.component.css",
  templateUrl: "./track-lessons-page.component.html"
})
export class TrackLessonsPageComponent implements OnInit {
  private readonly destroyRef = inject(DestroyRef);
  private readonly route = inject(ActivatedRoute);
  private readonly curriculum = inject(CurriculumDataService);

  readonly course = signal<CourseDocument | null>(null);
  readonly loading = signal(true);
  readonly loadError = signal(false);

  ngOnInit(): void {
    this.route.paramMap.pipe(
      map(params => params.get("track") ?? ""),
      distinctUntilChanged(),
      tap(() => {
        this.course.set(null);
        this.loading.set(true);
        this.loadError.set(false);
      }),
      switchMap(track => this.curriculum.loadCourse(track).pipe(
        catchError(() => {
          this.loading.set(false);
          this.loadError.set(true);
          return EMPTY;
        })
      )),
      takeUntilDestroyed(this.destroyRef)
    ).subscribe(course => {
      this.course.set(course);
      this.loading.set(false);
    });
  }

  formatCount(value: number): string {
    return new Intl.NumberFormat("ar-EG").format(value);
  }
}
