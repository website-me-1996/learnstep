import { CatalogMemory } from "./catalog-memory";
import { filterTracks } from "./catalog-search";
import { computed, Component, DestroyRef, OnInit, inject, signal } from "@angular/core";
import { takeUntilDestroyed } from "@angular/core/rxjs-interop";
import { RouterLink } from "@angular/router";
import { EMPTY, catchError } from "rxjs";
import { AppearancePreferencesService } from "../../core/services/appearance-preferences.service";
import { CurriculumDataService } from "../../core/services/curriculum-data.service";
import { CourseCatalogEntry, CourseTrack } from "../../shared/models/curriculum";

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
  readonly frontendJourney: readonly CourseTrack[] = ["html", "css", "js", "angular"];
  readonly independentTracks: readonly CourseTrack[] = ["database", "csharp"];
  readonly startGuideOpen = signal(false);
  readonly startGuideOptions = [
    {
      track: "html" as const,
      labelAr: "واجهات ويب؟",
      labelEn: "Web interfaces?",
      hintAr: "ابدأ بالدرس الأول في HTML",
      hintEn: "Start lesson 1 in HTML",
      badge: "HTML",
      route: ["/learning-paths", "html", "html-01-introduction"] as const
    },
    {
      track: "database" as const,
      labelAr: "بيانات؟",
      labelEn: "Databases & data?",
      hintAr: "ابدأ بالدرس الأول في SQL",
      hintEn: "Start lesson 1 in SQL",
      badge: "SQL",
      route: ["/learning-paths", "database", "dbms-ch01-l01"] as const
    },
    {
      track: "csharp" as const,
      labelAr: "برمجة تطبيقات؟",
      labelEn: "App programming?",
      hintAr: "ابدأ بالدرس الأول في C#",
      hintEn: "Start lesson 1 in C#",
      badge: "C#",
      route: ["/learning-paths", "csharp", "csharp-01-first-output"] as const
    }
  ] as const;

  toggleStartGuide(): void {
    this.startGuideOpen.update(open => !open);
  }

  private readonly memory = inject(CatalogMemory);
  readonly query = this.memory.courses;
  readonly results = computed(() => filterTracks(this.courses(), this.query()));

  courseFor(track: CourseTrack): CourseCatalogEntry | undefined {
    return this.courses().find(c => c.track === track);
  }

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

  shortTitle(track: CourseTrack): string {
    const labels: Record<CourseTrack, [string, string]> = {
      html: ["HTML", "HTML"], css: ["CSS", "CSS"], js: ["JavaScript", "JavaScript"],
      database: ["قواعد البيانات وSQL", "Databases & SQL"], angular: ["Angular", "Angular"], csharp: ["C#", "C#"]
    };
    return this.appearance.text(...labels[track]);
  }

  shortDescription(track: CourseTrack): string {
    const descriptions: Record<CourseTrack, [string, string]> = {
      html: ["ابنِ هيكل صفحة ويب.", "Build the structure of a web page."],
      css: ["نسّق صفحاتك بالألوان والتخطيط.", "Style pages with colors and layouts."],
      js: ["أضف التفاعل إلى صفحاتك.", "Make web pages interactive."],
      database: ["نظّم البيانات واستعلم عنها.", "Organize and query data."],
      angular: ["ابنِ تطبيقات ويب متكاملة.", "Build complete web applications."],
      csharp: ["تعلّم أساسيات البرمجة بلغة C#.", "Learn programming with C#."]
    };
    return this.appearance.text(...descriptions[track]);
  }
}
