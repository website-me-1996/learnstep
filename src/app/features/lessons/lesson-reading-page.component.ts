import { Component, DestroyRef, OnInit, inject, signal } from "@angular/core";
import { takeUntilDestroyed } from "@angular/core/rxjs-interop";
import { ActivatedRoute, RouterLink } from "@angular/router";
import { EMPTY, catchError, distinctUntilChanged, map, switchMap, tap } from "rxjs";
import { CurriculumDataService } from "../../core/services/curriculum-data.service";
import { CourseDocument, CourseLesson } from "../../shared/models/curriculum";

interface LessonSelection {
  course: CourseDocument;
  lesson: CourseLesson;
}

@Component({
  imports: [RouterLink],
  selector: "learnstep-lesson-reading-page",
  styleUrl: "./lesson-reading-page.component.css",
  templateUrl: "./lesson-reading-page.component.html"
})
export class LessonReadingPageComponent implements OnInit {
  private readonly destroyRef = inject(DestroyRef);
  private readonly route = inject(ActivatedRoute);
  private readonly curriculum = inject(CurriculumDataService);

  readonly selection = signal<LessonSelection | null>(null);
  readonly loading = signal(true);
  readonly loadError = signal(false);

  ngOnInit(): void {
    this.route.paramMap.pipe(
      map(params => ({
        track: params.get("track") ?? "",
        lessonId: params.get("lessonId") ?? ""
      })),
      distinctUntilChanged((left, right) => left.track === right.track && left.lessonId === right.lessonId),
      tap(() => {
        this.selection.set(null);
        this.loading.set(true);
        this.loadError.set(false);
      }),
      switchMap(({ track, lessonId }) => this.curriculum.loadCourse(track).pipe(
        map(course => {
          const lesson = course.lessons.find(item => item.id === lessonId);
          if (!lesson) throw new Error("Lesson not found.");
          return { course, lesson };
        }),
        catchError(() => {
          this.loading.set(false);
          this.loadError.set(true);
          return EMPTY;
        })
      )),
      takeUntilDestroyed(this.destroyRef)
    ).subscribe(selection => {
      this.selection.set(selection);
      this.loading.set(false);
    });
  }
}
