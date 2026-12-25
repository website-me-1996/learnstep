import { TrackCompletionService, type TrackCompletion, completedIds } from "../../core/services/track-completion.service";
import { LEARNER_STORAGE, LearnerStorageService } from "../../core/services/learner-storage.service";
import { AngularWorkspaceStorageService } from "../../core/services/angular-workspace-storage.service";
import { LearnerGrowthService } from "../../core/services/learner-growth.service";
import {
  FocusLessonMeta,
  LessonMasteryRecord,
  MasteryAnalysisResult,
  TrackKey,
  analyzeMasteryAndRecommend
} from "../../core/focus-ai";
import { firstValueFrom } from "rxjs";
import { certificateKey, parseCertificates, type CompletionCertificate } from "../../shared/models/certificates";
import { AccountCloudService } from "../../core/services/account-cloud.service";
import { APPEARANCE_THEMES } from "../../shared/models/appearance-preferences";
import { Component, DestroyRef, HostListener, OnInit, computed, effect, inject, signal } from "@angular/core";
import { RouterLink } from "@angular/router";
import { EMPTY, Subject, takeUntil, catchError } from "rxjs";
import { takeUntilDestroyed } from "@angular/core/rxjs-interop";
import { AppearancePreferencesService } from "../../core/services/appearance-preferences.service";
import { CurriculumDataService } from "../../core/services/curriculum-data.service";
import { LearnerResumeService } from "../../core/services/learner-resume.service";
import { LearnerProgressService } from "../../core/services/learner-progress.service";
import { CourseCatalogEntry, CourseTrack } from "../../shared/models/curriculum";
import { LearnerResumeError, LearnerResumeSelection } from "../../shared/models/learner-resume";
import { LearnerProgressResult, LearnerProgressSnapshot } from "../../shared/models/learner-progress";
import { learnerProgressErrorText } from "../../shared/utils/learner-progress-error";
import { SavedProjectDataComponent } from "./components/saved-project-data.component";

interface ResumeCard {
  kind: "lesson" | "track" | "complete";
  track: CourseTrack;
  route: readonly string[];
  lessonNumber?: number;
}

interface CurriculumChartSegment {
  track: CourseTrack;
  label: string;
  fullTitle: string;
  totalLessons: number;
  sharePercent: number;
  barPercent: number;
  color: string;
  dashLength: number;
  dashGap: number;
  dashOffset: number;
}

interface WeeklyBarPoint {
  at: number;
  attempts: number;
  label: string;
  x: number;
  y: number;
  width: number;
  height: number;
  cx: number;
  isPeak: boolean;
}

interface TrackProgressBar {
  track: CourseTrack;
  label: string;
  title: string;
  color: string;
  completed: number | null;
  total: number;
  percent: number;
  hasData: boolean;
}

const TRACK_COLORS: Record<CourseTrack, string> = {
  html: "#ea580c",
  css: "#2563eb",
  js: "#eab308",
  database: "#0d9488",
  angular: "#e11d48",
  csharp: "#7c3aed"
};

const CURRICULUM_DONUT_RADIUS = 42;
const CURRICULUM_DONUT_CIRCUMFERENCE = 2 * Math.PI * CURRICULUM_DONUT_RADIUS;
const PROGRESS_RING_RADIUS = 44;
const PROGRESS_RING_CIRCUMFERENCE = 2 * Math.PI * PROGRESS_RING_RADIUS;

@Component({
  imports: [RouterLink, SavedProjectDataComponent],
  selector: "learnstep-home-page",
  styleUrl: "./home-page.component.css",
  templateUrl: "./home-page.component.html"
})
export class HomePageComponent implements OnInit {
  private readonly destroyRef = inject(DestroyRef);
  private readonly curriculum = inject(CurriculumDataService);
  private readonly progressReader = inject(LearnerProgressService);
  private readonly resumeReader = inject(LearnerResumeService);
  readonly appearance = inject(AppearancePreferencesService);
  readonly cloud = inject(AccountCloudService);
  readonly signedIn = computed(() => !!this.cloud.account());
  readonly unlockedThemes = computed(() => APPEARANCE_THEMES.filter(theme => theme.stars <= this.appearance.stars()).length);
  readonly themeCount = APPEARANCE_THEMES.length;

  readonly courses = signal<readonly CourseCatalogEntry[]>([]);
  readonly progress = signal<LearnerProgressSnapshot | null>(null);
  readonly loading = signal(true);
  readonly loadError = signal(false);
  readonly progressError = signal<Extract<LearnerProgressResult, { ok: false }>["error"] | null>(null);
  readonly resume = signal<ResumeCard | null>(null);
  readonly resumeLoading = signal(true);
  readonly resumeError = signal<LearnerResumeError | null>(null);

  private readonly resumeRefresh = new Subject<void>();
  private readonly completion = inject(TrackCompletionService);
  private readonly storage = inject(LEARNER_STORAGE);
  private readonly learnerStorage = inject(LearnerStorageService, { optional: true });
  private readonly workspace = inject(AngularWorkspaceStorageService, { optional: true });
  private readonly growthReader = inject(LearnerGrowthService, { optional: true });
  readonly trackRows = signal<TrackCompletion[]>([]);
  readonly mastery = signal<MasteryAnalysisResult | null>(null);
  readonly hasSavedProject = signal(false);
  readonly certificates = signal<CompletionCertificate[] | null>(null);
  readonly latestCertificate = computed(() => [...(this.certificates() ?? [])].sort((a, b) => b.issuedAt - a.issuedAt)[0] ?? null);
  readonly trackCompleted = computed(() => {
    const rows = this.trackRows();
    return rows.length === 6 && rows.every(r => r.completed !== null) ? rows.reduce((n, r) => n + r.completed!, 0) : null;
  });
  readonly orderedCourses = computed<readonly CourseCatalogEntry[]>(() => {
    const list = this.courses();
    if (!this.signedIn() || !list.length) return list;
    const activeTrack = this.resume()?.track;
    const rank = (course: CourseCatalogEntry): number => {
      if (course.track === activeTrack) return 0;
      const row = this.trackRow(course.track);
      const completed = row?.completed ?? 0;
      const percent = row?.percent ?? 0;
      if (percent >= 100) return 3;
      if (completed > 0 || percent > 0) return 1;
      return 2;
    };
    return [...list].sort((a, b) => {
      const diff = rank(a) - rank(b);
      if (diff !== 0) return diff;
      const ap = this.trackRow(a.track)?.percent ?? 0;
      const bp = this.trackRow(b.track)?.percent ?? 0;
      if (rank(a) === 1 && ap !== bp) return bp - ap;
      return 0;
    });
  });

  readonly curriculumChart = computed<readonly CurriculumChartSegment[]>(() => {
    const list = this.courses();
    const total = list.reduce((sum, item) => sum + item.totalLessons, 0);
    if (!list.length || total <= 0) return [];
    const maxLessons = Math.max(1, ...list.map(item => item.totalLessons));
    const gap = list.length > 1 ? 3.2 : 0;
    let offset = 0;
    return list.map(course => {
      const fraction = course.totalLessons / total;
      const arc = fraction * CURRICULUM_DONUT_CIRCUMFERENCE;
      const dashLength = Math.max(0, arc - gap);
      const dashGap = Math.max(0, CURRICULUM_DONUT_CIRCUMFERENCE - dashLength);
      const segment: CurriculumChartSegment = {
        track: course.track,
        label: this.cardTitle(course.track),
        fullTitle: this.courseTitle(course),
        totalLessons: course.totalLessons,
        sharePercent: Math.round(fraction * 100),
        barPercent: Math.max(8, Math.round((course.totalLessons / maxLessons) * 100)),
        color: TRACK_COLORS[course.track],
        dashLength,
        dashGap,
        dashOffset: -offset
      };
      offset += arc;
      return segment;
    });
  });

  readonly progressRing = computed(() => {
    const data = this.progress();
    const total = this.totalLessons();
    const completed = this.trackCompleted() ?? data?.completedLessons ?? 0;
    const clampedCompleted = Math.max(0, completed);
    const percent = total > 0 ? Math.min(100, Math.round((clampedCompleted / total) * 100)) : 0;
    const dashOffset = PROGRESS_RING_CIRCUMFERENCE * (1 - percent / 100);
    return {
      completed: clampedCompleted,
      total,
      percent,
      circumference: PROGRESS_RING_CIRCUMFERENCE,
      dashOffset
    };
  });

  readonly weeklyBars = computed<readonly WeeklyBarPoint[]>(() => {
    const days = this.progress()?.weeklyActivity ?? [];
    if (!days.length) return [];
    const max = Math.max(1, ...days.map(day => day.attempts));
    const slotWidth = 280 / days.length;
    const barWidth = Math.min(24, Math.max(14, Math.floor(slotWidth * 0.56)));
    const baselineY = 92;
    const maxBarHeight = 68;
    return days.map((day, index) => {
      const height = day.attempts > 0 ? Math.max(8, Math.round((day.attempts / max) * maxBarHeight)) : 4;
      const cx = Math.round(index * slotWidth + slotWidth / 2);
      return {
        at: day.at,
        attempts: day.attempts,
        label: this.dayLabel(day.at),
        x: Math.round(cx - barWidth / 2),
        y: baselineY - height,
        width: barWidth,
        height,
        cx,
        isPeak: day.attempts > 0 && day.attempts === max
      };
    });
  });

  readonly weeklyHasActivity = computed(() => (this.progress()?.weeklyActivity ?? []).some(day => day.attempts > 0));

  readonly trackProgressBars = computed<readonly TrackProgressBar[]>(() => {
    const list = this.courses();
    if (!list.length) return [];
    return list.map(course => {
      const row = this.trackRow(course.track);
      const total = row?.total ?? course.totalLessons;
      const completed = row?.completed ?? null;
      const percent = row?.percent ?? (completed !== null && total > 0 ? Math.min(100, Math.round((completed / total) * 100)) : 0);
      return {
        track: course.track,
        label: this.cardTitle(course.track),
        title: this.courseTitle(course),
        color: TRACK_COLORS[course.track],
        completed,
        total,
        percent,
        hasData: completed !== null
      };
    });
  });

  constructor() {
    effect(onCleanup => {
      const profile = this.progress()?.profile.id;
      const account = this.cloud.account();
      const phase = this.cloud.phase();
      let active = true;
      onCleanup(() => { active = false; });
      this.trackRows.set([]);
      this.mastery.set(null);
      this.certificates.set(null);
      if (!profile) return;
      if (account && phase === "ready") {
        try {
          if (this.storage) {
            const raw = this.storage.getItem(certificateKey(profile));
            this.certificates.set(parseCertificates(raw === null ? null : JSON.parse(raw)));
          }
        } catch {}
      }
      void this.completion.read(profile).then(rows => {
        if (!active || this.destroyRef.destroyed) return;
        this.trackRows.set(rows);
        if (account) {
          void this.computeMastery(profile, rows, this.progress()?.journal?.events ?? []).then(result => {
            if (active && !this.destroyRef.destroyed) this.mastery.set(result);
          });
        }
      }).catch(() => {});
    });
  }

  trackRow(track: CourseTrack) { return this.trackRows().find(row => row.track === track); }
  showCardProgress(track: CourseTrack): boolean {
    const row = this.trackRow(track);
    if (!row || row.percent === null) return false;
    return this.signedIn() || (row.completed ?? 0) > 0 || row.percent > 0;
  }
  trackActionLabel(course: CourseCatalogEntry): string {
    const row = this.trackRow(course.track);
    if (this.signedIn()) {
      if (row?.percent !== null && row?.percent !== undefined && row.percent >= 100) {
        return this.appearance.text("مراجعة", "Review");
      }
      if (row && ((row.completed ?? 0) > 0 || (row.percent ?? 0) > 0)) {
        return this.appearance.text("متابعة", "Continue");
      }
      return this.appearance.text("ابدأ المسار", "Start path");
    }
    return `${this.formatCount(course.totalLessons)} ${this.appearance.text("درسًا", "lessons")}`;
  }
  private async computeMastery(
    profileId: string,
    rows: TrackCompletion[],
    events: readonly { track: string; lessonId: string; kind: string; passed?: boolean; concept?: string }[]
  ): Promise<MasteryAnalysisResult | null> {
    if (!this.learnerStorage || !this.curriculum.loadCompletionIndex) return null;
    try {
      const index = await firstValueFrom(this.curriculum.loadCompletionIndex());
      const growth = this.learnerStorage.read("growth", profileId);
      const csharp = this.learnerStorage.read("csharp", profileId);
      const angular = this.workspace ? await this.workspace.read(profileId).catch(() => null) : null;
      const curriculumByTrack: Record<TrackKey, FocusLessonMeta[]> = {};
      const historyMap: Record<string, LessonMasteryRecord> = {};
      const lessonIdByLegacy = new Map<string, string>();
      const conceptByLessonId = new Map<string, string>();
      for (const ev of events) {
        if (ev.concept && !conceptByLessonId.has(ev.lessonId)) conceptByLessonId.set(ev.lessonId, ev.concept);
      }
      for (const course of index) {
        const saved = course.track === "angular" ? angular : course.track === "csharp" ? csharp : growth;
        const solvedSet = saved?.ok ? completedIds(course, saved.value) : null;
        curriculumByTrack[course.track] = course.lessons.map((lesson, idx) => {
          if (lesson.legacyId) lessonIdByLegacy.set(lesson.legacyId, lesson.id);
          if (solvedSet?.has(lesson.id)) {
            historyMap[lesson.id] = { ...(historyMap[lesson.id] ?? {}), solved: true, opened: true };
          }
          const title = conceptByLessonId.get(lesson.id)
            ?? (lesson.legacyId ? conceptByLessonId.get(lesson.legacyId) : undefined)
            ?? `${this.cardTitle(course.track)} #${idx + 1}`;
          return { id: lesson.id, trackKey: course.track, title, task: title };
        });
      }
      for (const ev of events) {
        const canonicalId = lessonIdByLegacy.get(ev.lessonId) ?? ev.lessonId;
        const rec = historyMap[canonicalId] ?? {};
        rec.opened = true;
        if (ev.kind === "attempt" && ev.passed === false) rec.attempts = (rec.attempts ?? 0) + 1;
        if (ev.kind === "hint") rec.scaffoldUsed = true;
        historyMap[canonicalId] = rec;
      }
      const activeRow = rows.find(r => r.next !== null) ?? rows[0];
      const currentTrack: TrackKey = activeRow?.track ?? "html";
      const trackLessons = curriculumByTrack[currentTrack] ?? [];
      const currentIdx = activeRow?.next ? Math.max(0, trackLessons.findIndex(l => l.id === activeRow.next)) : 0;
      return analyzeMasteryAndRecommend(historyMap, curriculumByTrack, currentTrack, currentIdx);
    } catch {
      return null;
    }
  }
  private refreshSavedProjectFlag(): void {
    try {
      const result = this.growthReader?.read();
      if (!result || !result.ok || !result.value) {
        this.hasSavedProject.set(false);
        return;
      }
      const data = result.value.projectData;
      this.hasSavedProject.set(
        result.value.projectParts.length > 0 ||
        data.todos.length > 0 ||
        data.note.length > 0 ||
        data.gallery.length > 0 ||
        data.pageSection.title !== "ما أتعلمه الآن" ||
        data.pageSection.description !== "أبني صفحة شخصية خطوة خطوة."
      );
    } catch {
      this.hasSavedProject.set(false);
    }
  }
  trackColor(track: CourseTrack): string { return TRACK_COLORS[track]; }
  certDate(at: number) { return new Intl.DateTimeFormat(this.appearance.locale() === "en" ? "en-US" : "ar-EG", { dateStyle: "medium" }).format(at); }
  certificateTitle(track: CourseTrack) { const course = this.courses().find(x => x.track === track); return course ? this.courseTitle(course) : track; }

  ngOnInit(): void {
    this.loadCatalog();
    this.refreshLearner();
  }

  @HostListener("window:steplearn:progress-imported")
  refreshLearner(): void {
    this.loadProgress();
    this.loadResume();
    this.refreshSavedProjectFlag();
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

  loadResume(): void {
    this.resumeRefresh.next();
    this.resumeLoading.set(true);
    this.resume.set(null);
    this.resumeError.set(null);
    const result = this.resumeReader.selection();
    if (!result.ok) {
      this.resumeError.set(result.error);
      this.resumeLoading.set(false);
      return;
    }
    if (result.value === null) {
      this.resumeLoading.set(false);
      return;
    }
    if (result.value.kind === "track") {
      const { track, lessonId } = result.value;
      if (lessonId) {
        this.curriculum.loadCourse(track).pipe(takeUntil(this.resumeRefresh), takeUntilDestroyed(this.destroyRef)).subscribe({
          next: course => {
            const index = course.lessons.findIndex(lesson => lesson.id === lessonId);
            this.resume.set(index < 0 ? { kind: "track", track, route: ["/learning-paths", track] } :
              { kind: "lesson", track, route: ["/learning-paths", track, lessonId], lessonNumber: index + 1 });
            this.resumeLoading.set(false);
          },
          error: () => {
            this.resumeError.set("course-unavailable");
            this.resumeLoading.set(false);
          }
        });
        return;
      }
      this.resume.set({
        kind: "track",
        track: result.value.track,
        route: ["/learning-paths", result.value.track]
      });
      this.resumeLoading.set(false);
      return;
    }

    this.resolveLessonResume(result.value);
  }

  private resolveLessonResume(selection: Extract<LearnerResumeSelection, { kind: "lesson" }>): void {
    this.curriculum.loadCourse(selection.track).pipe(
      takeUntil(this.resumeRefresh),
      takeUntilDestroyed(this.destroyRef),
      catchError(() => {
        this.resumeError.set("course-unavailable");
        this.resumeLoading.set(false);
        return EMPTY;
      })
    ).subscribe(course => {
      const matches = course.lessons
        .map((lesson, index) => ({ lesson, index }))
        .filter(item => item.lesson.legacyId === selection.legacyId);
      if (matches.length !== 1) {
        this.resumeError.set("legacy-lesson-not-found");
        this.resumeLoading.set(false);
        return;
      }

      const currentIndex = matches[0].index;
      const targetIndex = selection.completed ? currentIndex + 1 : currentIndex;
      const target = course.lessons[targetIndex];
      if (!target && !selection.completed) {
        this.resumeError.set("legacy-lesson-not-found");
        this.resumeLoading.set(false);
        return;
      }

      this.resume.set(target
        ? {
            kind: "lesson",
            track: course.track,
            route: ["/learning-paths", course.track, target.id],
            lessonNumber: targetIndex + 1
          }
        : {
            kind: "complete",
            track: course.track,
            route: ["/learning-paths", course.track]
          });
      this.resumeLoading.set(false);
    });
  }

  resumeCourseTitle(): string {
    const track = this.resume()?.track;
    if (!track) return "";
    const course = this.courses().find(item => item.track === track);
    return course ? this.courseTitle(course) : track;
  }

  resumeDescription(): string {
    const resume = this.resume();
    if (!resume) return "";
    if (resume.kind === "track") {
      return this.appearance.text(
        "الموضع الدقيق داخل المحرر القديم غير مربوط بعد؛ هذا الرابط يفتح قائمة الدروس الفعلية.",
        "The exact position in the legacy editor is not connected yet; this opens the real lesson list."
      );
    }
    if (resume.kind === "complete") {
      return this.appearance.text(
        "المسار المحفوظ مكتمل؛ يمكنك مراجعة دروسه من صفحة المسار.",
        "The saved path is complete; you can review its lessons on the track page."
      );
    }
    return this.appearance.text(
      "افتح الدرس وجرّب التدريب. إكمال الدرس لا يُسجّل تلقائيًا.",
      "Open the lesson and try the exercise. Lesson completion is not recorded automatically."
    );
  }

  resumeAction(): string {
    const resume = this.resume();
    if (!resume) return "";
    if (resume.kind === "track" || resume.kind === "complete") {
      return this.appearance.text("افتح المسار", "Open track");
    }
    return this.appearance.text(
      `افتح الدرس ${this.formatCount(resume.lessonNumber ?? 0)}`,
      `Open lesson ${this.formatCount(resume.lessonNumber ?? 0)}`
    );
  }

  resumeErrorCopy(): string {
    const error = this.resumeError();
    const copy: Record<LearnerResumeError, [string, string]> = {
      "storage-unavailable": ["تخزين المتصفح غير متاح؛ لم نتمكن من قراءة موضع التعلم.", "Browser storage is unavailable, so the saved learning position could not be read."],
      "invalid-json": ["تعذر تحليل سجل التعلم المحفوظ.", "The saved learning record could not be parsed."],
      "invalid-registry": ["قائمة ملفات المتعلمين غير صالحة.", "The learner profile registry is invalid."],
      "unknown-profile": ["ملف المتعلم النشط غير موجود في القائمة المحفوظة.", "The active learner profile is not in the saved registry."],
      "invalid-resume-state": ["موضع الدرس المحفوظ غير صالح؛ لم نخمن وجهة بديلة.", "The saved lesson position is invalid; no replacement destination was guessed."],
      "invalid-resume-growth": ["سجل إكمال الدروس غير صالح؛ لم نخمن موضعًا بديلًا.", "The lesson completion record is invalid; no replacement position was guessed."],
      "course-unavailable": ["تعذر تحميل بيانات المسار المحفوظ.", "The saved track data could not be loaded."],
      "legacy-lesson-not-found": ["لم يطابق موضع التعلم درسًا واحدًا في المنهج الحالي.", "The saved position did not match exactly one lesson in the current curriculum."]
    };
    return error
      ? this.appearance.text(copy[error][0], copy[error][1])
      : this.appearance.text("تعذر قراءة موضع التعلم المحفوظ.", "The saved learning position could not be read.");
  }

  readonly weeklyMax = computed(() => Math.max(1, ...(this.progress()?.weeklyActivity ?? []).map(day => day.attempts)));
  readonly practiceRate = computed(() => {
    const coach = this.progress()?.weeklyCoaching;
    return coach && coach.tasks > 0 ? Math.round(100 * coach.passedTasks / coach.tasks) : null;
  });

  dayLabel(at: number): string {
    return new Intl.DateTimeFormat(this.appearance.locale() === "en" ? "en-US" : "ar-EG", { weekday: "short" }).format(at);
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

  cardTitle(track: CourseTrack): string {
    const titles: Record<CourseTrack, string> = { html: "HTML", css: "CSS", js: "JavaScript", database: "SQL", angular: "Angular", csharp: "C#" };
    return titles[track];
  }

  cardDescription(track: CourseTrack): string {
    const copy: Record<CourseTrack, [string, string]> = {
      html: ["أساسيات بناء صفحات الويب", "Build web page structure"],
      css: ["تصميم وتنسيق واجهات الويب", "Style web interfaces"],
      js: ["برمجة الويب التفاعلية", "Make web pages interactive"],
      database: ["قواعد البيانات والاستعلامات", "Databases and queries"],
      angular: ["تطوير تطبيقات الويب الحديثة", "Build modern web apps"],
      csharp: ["أساسيات البرمجة وتطوير التطبيقات", "Programming and app development"]
    };
    return this.appearance.text(...copy[track]);
  }

  courseDescription(course: CourseCatalogEntry): string {
    return this.appearance.locale() === "en" ? course.descriptionEn : course.description;
  }

  progressErrorCopy(): string {
    return learnerProgressErrorText(this.appearance, this.progressError());
  }
}
