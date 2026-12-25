import { CatalogMemory } from "./catalog-memory";
import { filterLessons } from "./catalog-search";
import { computed, Component, DestroyRef, HostListener, OnInit, inject, signal } from "@angular/core";
import { takeUntilDestroyed } from "@angular/core/rxjs-interop";
import { ActivatedRoute, RouterLink } from "@angular/router";
import { EMPTY, catchError, distinctUntilChanged, firstValueFrom, forkJoin, map, switchMap, tap } from "rxjs";
import { AppearancePreferencesService } from "../../core/services/appearance-preferences.service";
import { CurriculumLocaleService } from "../../core/services/curriculum-locale.service";
import { CurriculumDataService } from "../../core/services/curriculum-data.service";
import { LearnerStorageService } from "../../core/services/learner-storage.service";
import { AngularWorkspaceStorageService } from "../../core/services/angular-workspace-storage.service";
import { completedIds } from "../../core/services/track-completion.service";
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
  private readonly storage = inject(LearnerStorageService, { optional: true });
  private readonly workspace = inject(AngularWorkspaceStorageService, { optional: true });
  readonly appearance = inject(AppearancePreferencesService);

  readonly course = signal<CourseDocument | null>(null);
  readonly loading = signal(true);
  readonly loadError = signal(false);
  readonly localeUnavailable = signal(false);
  readonly completedSet = signal<ReadonlySet<string>>(new Set());
  private completionRequest = 0;

  private readonly memory = inject(CatalogMemory);
  readonly query = this.memory.lessons;
  readonly results = computed(() => filterLessons(this.course()?.lessons ?? [], this.query(), text => this.translate(text)));
  readonly completedCount = computed(() => {
    const lessons = this.course()?.lessons ?? [];
    const done = this.completedSet();
    return lessons.filter(item => done.has(item.id)).length;
  });
  readonly nextLesson = computed(() => {
    const lessons = this.course()?.lessons ?? [];
    const done = this.completedSet();
    return lessons.find(item => !done.has(item.id)) ?? null;
  });
  readonly nextLessonIndex = computed(() => {
    const target = this.nextLesson();
    if (!target) return -1;
    return (this.course()?.lessons ?? []).findIndex(item => item.id === target.id);
  });

  ngOnInit(): void {
    this.route.paramMap.pipe(
      map(params => params.get("track") ?? ""),
      distinctUntilChanged(),
      tap(track => {
        this.course.set(null);
        this.completedSet.set(new Set());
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
      void this.refreshCompletion(result.course);
    });
  }

  @HostListener("window:steplearn:progress-saved")
  @HostListener("window:steplearn:progress-imported")
  @HostListener("window:storage")
  onProgressUpdated(): void {
    const current = this.course();
    if (current) void this.refreshCompletion(current);
  }

  private async refreshCompletion(course: CourseDocument): Promise<void> {
    const request = ++this.completionRequest;
    if (!this.storage) return;
    try {
      const active = this.storage.activeProfile();
      if (!active.ok) {
        if (!this.destroyRef.destroyed && request === this.completionRequest) this.completedSet.set(new Set());
        return;
      }
      const profileId = active.value.profile.id;
      const index = await firstValueFrom(this.curriculum.loadCompletionIndex()).catch(() => null);
      const trackIndex = index?.find(entry => entry.track === course.track);
      if (!trackIndex) return;
      const saved = course.track === "angular"
        ? (this.workspace ? await this.workspace.read(profileId).catch(() => null) : null)
        : course.track === "csharp"
          ? this.storage.read("csharp", profileId)
          : this.storage.read("growth", profileId);
      const ids = saved?.ok ? completedIds(trackIndex, saved.value) : null;
      if (!this.destroyRef.destroyed && request === this.completionRequest && this.course()?.track === course.track) {
        this.completedSet.set(ids ?? new Set());
      }
    } catch {
      if (!this.destroyRef.destroyed && request === this.completionRequest) this.completedSet.set(new Set());
    }
  }

  isCompleted(lessonId: string): boolean {
    return this.completedSet().has(lessonId);
  }

  isNext(lessonId: string): boolean {
    return this.completedCount() > 0 && this.nextLesson()?.id === lessonId;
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
