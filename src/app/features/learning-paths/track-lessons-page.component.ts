import { CatalogMemory } from "./catalog-memory";
import { filterLessons } from "./catalog-search";
import { computed, Component, DestroyRef, OnInit, inject, signal } from "@angular/core";
import { takeUntilDestroyed } from "@angular/core/rxjs-interop";
import { ActivatedRoute, RouterLink } from "@angular/router";
import { EMPTY, catchError, distinctUntilChanged, forkJoin, map, switchMap, tap } from "rxjs";
import { AppearancePreferencesService } from "../../core/services/appearance-preferences.service";
import { CurriculumLocaleService } from "../../core/services/curriculum-locale.service";
import { CurriculumDataService } from "../../core/services/curriculum-data.service";
import { CourseDocument } from "../../shared/models/curriculum";

@Component({
  imports: [RouterLink],
  selector: "learnstep-track-lessons-page",
  styleUrls: ["./track-lessons-page.component.css", "./search.css"],
  templateUrl: "./track-lessons-page.component.html"
})
export class TrackLessonsPageComponent implements OnInit {
  private readonly destroyRef = inject(DestroyRef);
  private readonly route = inject(ActivatedRoute);
  private readonly curriculum = inject(CurriculumDataService);
  private readonly locale = inject(CurriculumLocaleService);
  readonly appearance = inject(AppearancePreferencesService);

  readonly course = signal<CourseDocument | null>(null);
  readonly loading = signal(true);
  readonly loadError = signal(false);
  readonly localeUnavailable = signal(false);

  private readonly memory = inject(CatalogMemory);
  readonly query = this.memory.lessons;
  readonly results = computed(() => filterLessons(this.course()?.lessons ?? [], this.query(), text => this.translate(text)));

  ngOnInit(): void {
    this.route.paramMap.pipe(
      map(params => params.get("track") ?? ""),
      distinctUntilChanged(),
      tap(track => {
        this.course.set(null);
        this.memory.select(track);
        this.loading.set(true);
        this.loadError.set(false);
        this.localeUnavailable.set(false);
      }),
      switchMap(track => forkJoin({
        course: this.curriculum.loadCourse(track),
        localeAvailable: this.locale.load(track)
      }).pipe(
        catchError(() => {
          this.loading.set(false);
          this.loadError.set(true);
          return EMPTY;
        })
      )),
      takeUntilDestroyed(this.destroyRef)
    ).subscribe(result => {
      this.course.set(result.course);
      this.localeUnavailable.set(!result.localeAvailable);
      this.loading.set(false);
    });
  }

  formatCount(value: number): string {
    return new Intl.NumberFormat(this.appearance.locale() === "en" ? "en-US" : "ar-EG").format(value);
  }

  translate(value: string): string {
    return this.locale.translate(this.course()?.track ?? "", value);
  }

  direction(value: string): "ltr" | "rtl" {
    return this.locale.direction(this.course()?.track ?? "", value);
  }
}
