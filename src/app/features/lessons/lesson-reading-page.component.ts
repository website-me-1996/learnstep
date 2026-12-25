import { PublicHintComponent } from "./public-hint.component";
import { FocusToolbarComponent } from "./focus/focus-toolbar.component";
import { FloatingCameraPipComponent } from "./focus/floating-camera-pip.component";
import { FocusAiService } from "../../core/services/focus-ai.service";
import { ConfirmationService } from "../../core/services/confirmation.service";
import { AngularSessionComponent } from "./special/angular-session.component";
import { CsharpSessionComponent } from "./special/csharp-session.component";
import { WebEditorComponent } from "./web/web-editor.component";
import { DatabaseSessionComponent } from "./database/database-session.component";
import { linkedSignal, viewChild, computed, Component, DestroyRef, HostListener, OnInit, inject, signal } from "@angular/core";
import { readingPosition } from "./reading-position";
import { takeUntilDestroyed, toSignal } from "@angular/core/rxjs-interop";
import { ActivatedRoute, RouterLink } from "@angular/router";
import { EMPTY, catchError, distinctUntilChanged, forkJoin, map, switchMap, tap } from "rxjs";
import { AppearancePreferencesService } from "../../core/services/appearance-preferences.service";
import { CurriculumLocaleService } from "../../core/services/curriculum-locale.service";
import { CurriculumDataService } from "../../core/services/curriculum-data.service";
import { LearnerStorageService } from "../../core/services/learner-storage.service";
import { AngularWorkspaceStorageService } from "../../core/services/angular-workspace-storage.service";
import { lessonComplete } from "../../shared/models/web-progress";
import { CourseDocument, CourseLesson } from "../../shared/models/curriculum";

interface LessonSelection {
  course: CourseDocument;
  lesson: CourseLesson;
}

@Component({
  imports: [RouterLink, PublicHintComponent, FocusToolbarComponent, FloatingCameraPipComponent, AngularSessionComponent, CsharpSessionComponent, DatabaseSessionComponent, WebEditorComponent],
  selector: "learnstep-lesson-reading-page",
  styleUrl: "./lesson-reading-page.component.css",
  templateUrl: "./lesson-reading-page.component.html"
})
export class LessonReadingPageComponent implements OnInit {
  private readonly confirmation = inject(ConfirmationService);
  // Query the template reference so other tracks do not eagerly import CodeMirror.
  private readonly session = viewChild<{ hasChanges(): boolean; activeStep(): number }>("webSession");
  private readonly csharpSession = viewChild<{ activeStep(): number }>("csharpSession");

  private readonly angularSession = viewChild<{ dirty(): boolean; building(): boolean; activeStep(): number }>("angularSession");
  canLeave() {
    const ng = this.angularSession();
    if (ng?.dirty() || ng?.building()) return this.confirmation.ask(
      this.appearance.text("مغادرة مساحة Angular؟", "Leave Angular workspace?"),
      this.appearance.text("سيتوقف البناء وستفقد أي تغييرات غير محفوظة.", "Any running build will stop and unsaved edits will be lost."),
      this.appearance.text("مغادرة", "Leave"));
    if (!this.session()?.hasChanges()) return true;
    return this.confirmation.ask(
      this.appearance.text("مغادرة الدرس دون حفظ؟", "Leave the lesson without saving?"),
      this.appearance.text("اختار إلغاء ثم احفظ المسودة للاحتفاظ بتغييرات الكود.", "Cancel and save your draft to keep the code changes."),
      this.appearance.text("مغادرة دون حفظ", "Leave without saving"));
  }

  private readonly destroyRef = inject(DestroyRef);
  private readonly route = inject(ActivatedRoute);
  private readonly curriculum = inject(CurriculumDataService);
  private readonly locale = inject(CurriculumLocaleService);
  private readonly storage = inject(LearnerStorageService, { optional: true });
  private readonly workspace = inject(AngularWorkspaceStorageService, { optional: true });
  readonly appearance = inject(AppearancePreferencesService);
  readonly focusAi = inject(FocusAiService);

  readonly selection = signal<LessonSelection | null>(null);
  readonly loading = signal(true);
  readonly loadError = signal(false);
  readonly localeUnavailable = signal(false);
  readonly lessonCompleted = signal(false);
  readonly practiceLab = signal<{ labId: string; title: readonly [string, string]; route: readonly string[] } | null>(null);
  readonly showAllReferenceSteps = signal(false);
  private completionCheckId = 0;

  private readonly params = toSignal(this.route.queryParamMap);
  readonly index = computed(() => readingPosition(this.params()?.get("step") ?? null, this.selection()?.lesson.steps.length ?? 0));
  readonly activeStepIndex = computed(() => {
    const total = this.selection()?.lesson.steps.length ?? 0;
    if (!total) return 0;
    const active = this.session()?.activeStep() ?? this.csharpSession()?.activeStep() ?? this.angularSession()?.activeStep();
    if (typeof active === "number") return Math.min(Math.max(0, active), total - 1);
    return this.index();
  });
  readonly step = computed(() => this.selection()?.lesson.steps[this.activeStepIndex()]);
  readonly allSteps = computed(() => this.showAllReferenceSteps() || this.params()?.get("view") === "all");
  readonly readingRequested = computed(() => this.allSteps() || this.params()?.has("step") === true);

  readonly hintCount = linkedSignal({ source: this.step, computation: () => 0 });
  readonly web = computed(() => ["html", "css", "js"].includes(this.selection()?.course.track ?? ""));

  count(n: number): string {
    return new Intl.NumberFormat(this.appearance.locale() === "en" ? "en-US" : "ar-EG").format(n);
  }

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
        this.localeUnavailable.set(false);
      }),
      switchMap(({ track, lessonId }) => forkJoin({
        course: this.curriculum.loadCourse(track),
        localeAvailable: this.locale.load(track)
      }).pipe(
        map(({ course, localeAvailable }) => {
          const lesson = course.lessons.find(item => item.id === lessonId);
          if (!lesson) throw new Error("Lesson not found.");
          return { course, lesson, localeAvailable };
        }),
        catchError(() => {
          this.loading.set(false);
          this.loadError.set(true);
          return EMPTY;
        })
      )),
      takeUntilDestroyed(this.destroyRef)
    ).subscribe(({ course, lesson, localeAvailable }) => {
      this.selection.set({ course, lesson });
      this.showAllReferenceSteps.set(false);
      this.lessonCompleted.set(false);
      this.practiceLab.set(null);
      if (course.track === "database") {
        void import("./database/engine/database-lesson-catalog").then(mod => {
          if (this.destroyRef.destroyed || this.selection()?.lesson.id !== lesson.id) return;
          const idx = course.lessons.indexOf(lesson);
          this.practiceLab.set(mod.databaseLessonPracticeLab({ ...lesson, order: Math.max(0, idx) }));
        }).catch(() => {});
      }
      void this.refreshCompletion(course.track, lesson);
      this.focusAi.resetForLesson(lesson.id);
      this.localeUnavailable.set(!localeAvailable);
      this.loading.set(false);
    });
  }

  @HostListener("window:steplearn:progress-saved")
  @HostListener("window:steplearn:progress-imported")
  @HostListener("window:storage")
  onProgressUpdated(): void {
    const current = this.selection();
    if (current) void this.refreshCompletion(current.course.track, current.lesson);
  }

  private async refreshCompletion(track: string, lesson: CourseLesson): Promise<void> {
    const checkId = ++this.completionCheckId;
    if (!this.storage) return;
    try {
      const active = this.storage.activeProfile();
      if (!active.ok) {
        if (!this.destroyRef.destroyed && checkId === this.completionCheckId) this.lessonCompleted.set(false);
        return;
      }
      const profileId = active.value.profile.id;
      let done = false;
      if (track === "angular") {
        const saved = this.workspace ? await this.workspace.read(profileId).catch(() => null) : null;
        const val = saved?.ok && saved.value && typeof saved.value === "object" ? saved.value as Record<string, unknown> : null;
        const progress = val?.["progress"] && typeof val["progress"] === "object" ? val["progress"] as Record<string, unknown> : null;
        done = Array.isArray(progress?.["completed"]) && progress["completed"].includes(lesson.id);
      } else if (track === "csharp") {
        const saved = this.storage.read("csharp", profileId);
        const val = saved.ok && saved.value && typeof saved.value === "object" ? saved.value as Record<string, unknown> : null;
        const lessons = val?.["lessons"] && typeof val["lessons"] === "object" ? val["lessons"] as Record<string, unknown> : null;
        const entry = lessons?.[lesson.id] && typeof lessons[lesson.id] === "object" ? lessons[lesson.id] as Record<string, unknown> : null;
        done = entry?.["completed"] === true;
      } else {
        const saved = this.storage.read("growth", profileId);
        const val = saved.ok && saved.value && typeof saved.value === "object" && !Array.isArray(saved.value)
          ? saved.value as Record<string, unknown>
          : null;
        done = !!val && !!lesson.legacyId && lessonComplete(val, lesson.legacyId);
      }
      if (!this.destroyRef.destroyed && checkId === this.completionCheckId && this.selection()?.lesson.id === lesson.id) {
        this.lessonCompleted.set(done);
      }
    } catch {
      if (!this.destroyRef.destroyed && checkId === this.completionCheckId) this.lessonCompleted.set(false);
    }
  }

  translate(track: string, value: string): string {
    return this.locale.translate(track, value);
  }

  direction(track: string, value: string): "ltr" | "rtl" {
    return this.locale.direction(track, value);
  }

  onReferenceToggle(event: Event): void {
    const details = event.target as HTMLDetailsElement | null;
    const refKind = details?.dataset["lessonReference"];
    if (details?.open && this.focusAi.curtainActive() && refKind === "example") {
      this.focusAi.consumeShieldOnReferenceOpen();
    }
  }
}
