import { PublicHintComponent } from "./public-hint.component";
import { FocusToolbarComponent } from "./focus/focus-toolbar.component";
import { FloatingCameraPipComponent } from "./focus/floating-camera-pip.component";
import { FocusAiService } from "../../core/services/focus-ai.service";
import { ConfirmationService } from "../../core/services/confirmation.service";
import { AngularSessionComponent } from "./special/angular-session.component";
import { CsharpSessionComponent } from "./special/csharp-session.component";
import { WebEditorComponent } from "./web/web-editor.component";
import { DatabaseSessionComponent } from "./database/database-session.component";
import { linkedSignal, viewChild, computed, Component, DestroyRef, OnInit, inject, signal } from "@angular/core";
import { readingPosition } from "./reading-position";
import { takeUntilDestroyed, toSignal } from "@angular/core/rxjs-interop";
import { ActivatedRoute, RouterLink } from "@angular/router";
import { EMPTY, catchError, distinctUntilChanged, forkJoin, map, switchMap, tap } from "rxjs";
import { AppearancePreferencesService } from "../../core/services/appearance-preferences.service";
import { CurriculumLocaleService } from "../../core/services/curriculum-locale.service";
import { CurriculumDataService } from "../../core/services/curriculum-data.service";
import { CourseDocument, CourseLesson } from "../../shared/models/curriculum";
import { LessonStatusBannerComponent, LessonStatusStep, LessonStepKind } from "./lesson-status-banner.component";

interface LessonSelection {
  course: CourseDocument;
  lesson: CourseLesson;
}

@Component({
  imports: [RouterLink, PublicHintComponent, FocusToolbarComponent, FloatingCameraPipComponent, AngularSessionComponent, CsharpSessionComponent, DatabaseSessionComponent, WebEditorComponent, LessonStatusBannerComponent],
  selector: "learnstep-lesson-reading-page",
  styleUrl: "./lesson-reading-page.component.css",
  templateUrl: "./lesson-reading-page.component.html"
})
export class LessonReadingPageComponent implements OnInit {
  private readonly confirmation = inject(ConfirmationService);
  // Query the template reference so other tracks do not eagerly import CodeMirror.
  private readonly session = viewChild<{hasChanges(): boolean}>("webSession");

  private readonly angularSession=viewChild<{dirty():boolean;building():boolean}>("angularSession");
  canLeave() {
    const ng=this.angularSession();
    if(ng?.dirty() || ng?.building()) return this.confirmation.ask(
      this.appearance.text("مغادرة مساحة Angular؟","Leave Angular workspace?"),
      this.appearance.text("سيتوقف البناء وستفقد أي تغييرات غير محفوظة.","Any running build will stop and unsaved edits will be lost."),
      this.appearance.text("مغادرة","Leave"));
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
  readonly appearance = inject(AppearancePreferencesService);
  readonly focusAi = inject(FocusAiService);

  readonly selection = signal<LessonSelection | null>(null);
  readonly loading = signal(true);
  readonly loadError = signal(false);
  readonly localeUnavailable = signal(false);

  private readonly params = toSignal(this.route.queryParamMap);
  readonly index = computed(() => readingPosition(this.params()?.get("step") ?? null, this.selection()?.lesson.steps.length ?? 0));
  readonly step = computed(() => this.selection()?.lesson.steps[this.index()]);
  readonly allSteps = computed(() => this.params()?.get("view") === "all");
  readonly readingRequested = computed(() => this.allSteps() || this.params()?.has("step") === true);
  readonly statusSteps = computed<readonly LessonStatusStep[]>(() => (this.selection()?.lesson.steps ?? []).map((item, index) => ({
    id: item.id,
    label: item.title || `الخطوة ${index + 1}`,
    kind: this.stepKind(item.type)
  })));
  readonly statusKind = computed<LessonStepKind>(() => this.stepKind(this.step()?.type));

  readonly hintCount = linkedSignal({ source:this.step, computation:() => 0 });
  readonly web = computed(() => ["html","css","js"].includes(this.selection()?.course.track ?? ""));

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
      this.focusAi.resetForLesson(lesson.id);
      this.localeUnavailable.set(!localeAvailable);
      this.loading.set(false);
    });
  }

  translate(track: string, value: string): string {
    return this.locale.translate(track, value);
  }

  direction(track: string, value: string): "ltr" | "rtl" {
    return this.locale.direction(track, value);
  }

  stepKind(type: string | undefined): LessonStepKind {
    if (type === "quiz" || type === "diagnose") return "quiz";
    if (["practice", "experiment", "repair", "edit", "build", "transfer"].includes(type ?? "")) return "practice";
    return "reading";
  }

  onReferenceToggle(event: Event): void {
    const details = event.target as HTMLDetailsElement | null;
    const refKind = details?.dataset["lessonReference"];
    if (details?.open && this.focusAi.curtainActive() && refKind === "example") {
      this.focusAi.consumeShieldOnReferenceOpen();
    }
  }
}
