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
import { CourseDocument, CourseLesson } from "../../shared/models/curriculum";

export type LessonStatusFilter = "all" | "incomplete" | "completed";

interface LessonItem {
  lesson: CourseLesson;
  index: number;
}

interface LessonGroup {
  key: string;
  title: string;
  items: LessonItem[];
  completedCount: number;
  totalInGroup: number;
  remainingMinutes: number;
  hasNext: boolean;
}

const JS_CHAPTERS: readonly { max: number; key: string; ar: string; en: string }[] = [
  { max: 10, key: "js-ch1", ar: "الأساسيات والمتغيرات وأنواع البيانات", en: "Basics, Variables & Data Types" },
  { max: 21, key: "js-ch2", ar: "المعاملات والشروط والمنطق", en: "Operators, Conditionals & Logic" },
  { max: 27, key: "js-ch3", ar: "الحلقات والتحكم في التدفق", en: "Loops & Control Flow" },
  { max: 36, key: "js-ch4", ar: "النصوص والأعداد", en: "Strings & Numbers" },
  { max: 44, key: "js-ch5", ar: "الدوال والمؤقتات", en: "Functions & Timers" },
  { max: 60, key: "js-ch6", ar: "الكائنات والنطاق والتواريخ", en: "Objects, Scope & Dates" },
  { max: 81, key: "js-ch7", ar: "المصفوفات والمجموعات والتكرار", en: "Arrays, Collections & Iteration" },
  { max: 99, key: "js-ch8", ar: "الأنواع المتقدمة وجودة الكود", en: "Advanced Types & Code Quality" },
  { max: 999, key: "js-ch9", ar: "DOM وواجهات الويب والبرمجة غير المتزامنة", en: "DOM, Web APIs & Async JS" }
];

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
  readonly statusFilter = signal<LessonStatusFilter>("all");
  private readonly toggledGroups = signal<Record<string, boolean>>({});
  private completionRequest = 0;

  private readonly memory = inject(CatalogMemory);
  readonly query = this.memory.lessons;
  readonly results = computed(() => filterLessons(this.course()?.lessons ?? [], this.query(), text => this.translate(text)));
  readonly filteredResults = computed(() => {
    const mode = this.statusFilter();
    const done = this.completedSet();
    return this.results().filter(({ lesson }) =>
      mode === "all" ? true : mode === "completed" ? done.has(lesson.id) : !done.has(lesson.id)
    );
  });
  readonly completedCount = computed(() => {
    const lessons = this.course()?.lessons ?? [];
    const done = this.completedSet();
    return lessons.filter(item => done.has(item.id)).length;
  });
  readonly incompleteCount = computed(() =>
    Math.max(0, (this.course()?.lessons.length ?? 0) - this.completedCount())
  );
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
  readonly groups = computed<readonly LessonGroup[]>(() => {
    const course = this.course();
    if (!course) return [];
    const done = this.completedSet();
    const nextId = this.nextLesson()?.id ?? null;
    const totals = new Map<string, LessonGroup>();
    course.lessons.forEach((lesson, index) => {
      const meta = this.groupMeta(course.track, lesson, index);
      let group = totals.get(meta.key);
      if (!group) {
        group = { key: meta.key, title: meta.title, items: [], completedCount: 0, totalInGroup: 0, remainingMinutes: 0, hasNext: false };
        totals.set(meta.key, group);
      }
      group.totalInGroup++;
      if (done.has(lesson.id)) {
        group.completedCount++;
      } else {
        group.remainingMinutes += this.estimateLessonMinutes(lesson);
      }
      if (nextId !== null && lesson.id === nextId) group.hasNext = true;
    });
    for (const item of this.filteredResults()) {
      const meta = this.groupMeta(course.track, item.lesson, item.index);
      const group = totals.get(meta.key);
      if (group) group.items.push(item);
    }
    return [...totals.values()].filter(group => group.items.length > 0);
  });

  setStatusFilter(filter: LessonStatusFilter): void {
    this.statusFilter.set(filter);
  }

  estimateLessonMinutes(lesson: CourseLesson): number {
    if (lesson.duration) {
      const normalized = lesson.duration.replace(/[٠-٩]/g, d => String(d.charCodeAt(0) - 1632));
      const match = normalized.match(/\d+/);
      if (match) {
        const parsed = Number.parseInt(match[0], 10);
        if (Number.isFinite(parsed) && parsed > 0) return Math.min(180, Math.max(1, parsed));
      }
    }
    return Math.max(4, lesson.steps.length * 3 + (lesson.bugRepair ? 3 : 0) + (lesson.command ? 5 : 0));
  }

  remainingTimeLabel(minutes: number): string {
    if (minutes <= 0) return this.appearance.text("مكتمل ✓", "Completed ✓");
    return this.appearance.text(`متبقٍ ~${this.formatCount(minutes)} د`, `~${this.formatCount(minutes)} min left`);
  }

  private groupMeta(track: string, lesson: CourseLesson, index: number): { key: string; title: string } {
    if (track === "database") {
      if (lesson.chapter) {
        return {
          key: lesson.chapter.id,
          title: this.appearance.locale() === "en" ? lesson.chapter.titleEn : lesson.chapter.titleAr
        };
      }
      const mod = lesson.module || lesson.skill || "other";
      if (mod === "phase-2-system-analysis") {
        return { key: mod, title: this.appearance.text("المرحلة 2: نسأل عن الواقع قبل اختيار الجداول", "Phase 2: Asking About Reality Before Choosing Tables") };
      }
      if (mod === "phase-12-capstones") {
        return { key: mod, title: this.appearance.text("المرحلة 12: تسليم منتج حقيقي (مشاريع التخرج)", "Phase 12: Real Product Delivery (Capstone Projects)") };
      }
      const rawPhase = lesson.phase?.split(" — ")[0] || lesson.skill || mod;
      const tr = this.translate(rawPhase);
      return { key: mod, title: tr.split(" — ")[0] };
    }
    if (track === "js" && (!lesson.skill || lesson.skill === "JavaScript Core Concepts")) {
      const num = index + 1;
      const chapter = JS_CHAPTERS.find(ch => num <= ch.max) ?? JS_CHAPTERS[JS_CHAPTERS.length - 1];
      return { key: chapter.key, title: this.appearance.text(chapter.ar, chapter.en) };
    }
    const raw = lesson.skill || lesson.module || this.course()?.title || track;
    return { key: raw, title: this.translate(raw) };
  }

  isGroupOpen(group: LessonGroup, groupIndex: number): boolean {
    if (this.query().trim() || this.statusFilter() !== "all") return true;
    const manual = this.toggledGroups()[group.key];
    if (typeof manual === "boolean") return manual;
    if (group.hasNext) return true;
    return !this.nextLesson() && groupIndex === 0;
  }

  onGroupToggle(key: string, event: Event): void {
    if (this.query().trim() || this.statusFilter() !== "all") return;
    const open = (event.target as HTMLDetailsElement | null)?.open;
    if (typeof open === "boolean") {
      this.toggledGroups.update(prev => (prev[key] === open ? prev : { ...prev, [key]: open }));
    }
  }

  ngOnInit(): void {
    this.route.paramMap.pipe(
      map(params => params.get("track") ?? ""),
      distinctUntilChanged(),
      tap(track => {
        this.course.set(null);
        this.completedSet.set(new Set());
        this.statusFilter.set("all");
        this.toggledGroups.set({});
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
