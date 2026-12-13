import { CatalogMemory } from "./catalog-memory";
import { filterTracks } from "./catalog-search";
import { computed, Component, DestroyRef, OnInit, inject, signal } from "@angular/core";
import { takeUntilDestroyed } from "@angular/core/rxjs-interop";
import { RouterLink } from "@angular/router";
import { EMPTY, catchError } from "rxjs";
import { AppearancePreferencesService } from "../../core/services/appearance-preferences.service";
import { CurriculumDataService } from "../../core/services/curriculum-data.service";
import { CourseCatalogEntry } from "../../shared/models/curriculum";

@Component({
  imports: [RouterLink],
  selector: "learnstep-learning-paths-page",
  styleUrls: ["./learning-paths-page.component.css", "./search.css"],
  templateUrl: "./learning-paths-page.component.html"
})
export class LearningPathsPageComponent implements OnInit {
  private readonly destroyRef = inject(DestroyRef);
  private readonly curriculum = inject(CurriculumDataService);
  readonly appearance = inject(AppearancePreferencesService);

  readonly courses = signal<readonly CourseCatalogEntry[]>([]);
  readonly loading = signal(true);
  readonly loadError = signal(false);

  private readonly memory = inject(CatalogMemory);
  readonly query = this.memory.courses;
  readonly results = computed(() => filterTracks(this.courses(), this.query()));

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
    return new Intl.NumberFormat(this.appearance.locale() === "en" ? "en-US" : "ar-EG").format(value);
  }

  courseTitle(course: CourseCatalogEntry): string {
    return this.appearance.locale() === "en" ? course.titleEn : course.title;
  }

  courseDescription(course: CourseCatalogEntry): string {
    return this.appearance.locale() === "en" ? course.descriptionEn : course.description;
  }
}
