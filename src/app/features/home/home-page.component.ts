import { TrackCompletionService, type TrackCompletion } from "../../core/services/track-completion.service";
import { LEARNER_STORAGE } from "../../core/services/learner-storage.service";
import { certificateKey, parseCertificates, type CompletionCertificate } from "../../shared/models/certificates";
import { AccountCloudService } from "../../core/services/account-cloud.service";
import { APPEARANCE_THEMES } from "../../shared/models/appearance-preferences";
import { HomeActivityComponent } from "./components/home-activity.component";
import { Topic } from "../../core/services/learner-activity.service";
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
import { ModelPanelComponent } from "../settings/model-panel.component";

interface ResumeCard {
  kind: "lesson" | "track" | "complete";
  track: CourseTrack;
  route: readonly string[];
  lessonNumber?: number;
}

@Component({
  imports: [HomeActivityComponent, ModelPanelComponent, RouterLink, SavedProjectDataComponent],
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
  readonly topic = signal<Topic | null>(null);
  readonly resume = signal<ResumeCard | null>(null);
  readonly resumeLoading = signal(true);
  readonly resumeError = signal<LearnerResumeError | null>(null);

  private readonly resumeRefresh = new Subject<void>();
  private readonly completion = inject(TrackCompletionService);
  private readonly storage = inject(LEARNER_STORAGE);
  readonly trackRows = signal<TrackCompletion[]>([]);
  readonly certificates = signal<CompletionCertificate[]|null>(null);
  readonly latestCertificate = computed(() => [...(this.certificates()??[])].sort((a,b)=>b.issuedAt-a.issuedAt)[0]??null);
  readonly trackCompleted = computed(() => {
    const rows=this.trackRows();
    return rows.length===6&&rows.every(r=>r.completed!==null)?rows.reduce((n,r)=>n+r.completed!,0):null;
  });
  constructor(){
    effect(onCleanup=>{
      const profile=this.progress()?.profile.id, account=this.cloud.account(), phase=this.cloud.phase();
      let active=true;onCleanup(()=>{active=false;});
      this.trackRows.set([]);this.certificates.set(null);
      if(!profile||!account||phase!=="ready")return;
      try {
        if(this.storage){const raw=this.storage.getItem(certificateKey(profile));this.certificates.set(parseCertificates(raw===null?null:JSON.parse(raw)));}
      }catch{}
      void this.completion.read(profile).then(rows=>{
        if(active&&!this.destroyRef.destroyed)this.trackRows.set(rows);
      }).catch(()=>{});
    });
  }
  trackRow(track:CourseTrack){return this.trackRows().find(row=>row.track===track);}
  certDate(at:number){return new Intl.DateTimeFormat(this.appearance.locale()==="en"?"en-US":"ar-EG",{dateStyle:"medium"}).format(at);}
  certificateTitle(track:CourseTrack){const course=this.courses().find(x=>x.track===track);return course?this.courseTitle(course):track;}


  ngOnInit(): void {
    this.loadCatalog();
    this.refreshLearner();
  }

  @HostListener("window:steplearn:progress-imported")
  refreshLearner(): void {
    this.loadProgress();
    this.loadResume();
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
    this.topic.set(null);
    this.resumeError.set(null);
    const result = this.resumeReader.selection();
    if (!result.ok) {
      this.resumeError.set(result.error);
      this.resumeLoading.set(false);
      return;
    }
    if (result.value === null) {
      this.topic.set({ track: "html", index: 0, title: "HTML" });
      this.resumeLoading.set(false);
      return;
    }
    if (result.value.kind === "track") {
      const { track, lessonId } = result.value;
      if (lessonId) {
        this.curriculum.loadCourse(track).pipe(takeUntil(this.resumeRefresh),takeUntilDestroyed(this.destroyRef)).subscribe({
          next: course => {
            const index = course.lessons.findIndex(lesson => lesson.id === lessonId);
            this.resume.set(index < 0 ? { kind:"track", track, route:["/learning-paths",track] } :
              { kind:"lesson", track, route:["/learning-paths",track,lessonId], lessonNumber:index+1 });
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
      this.topic.set({ track: course.track, index: Number(selection.legacyId.split(":")[1]), title: matches[0].lesson.title });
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
    const titles: Record<CourseTrack,string> = {html:"HTML",css:"CSS",js:"JavaScript",database:"SQL",angular:"Angular",csharp:"C#"};
    return titles[track];
  }

  cardDescription(track: CourseTrack): string {
    const copy: Record<CourseTrack,[string,string]> = {
      html:["أساسيات بناء صفحات الويب","Build web page structure"],
      css:["تصميم وتنسيق واجهات الويب","Style web interfaces"],
      js:["برمجة الويب التفاعلية","Make web pages interactive"],
      database:["قواعد البيانات والاستعلامات","Databases and queries"],
      angular:["تطوير تطبيقات الويب الحديثة","Build modern web apps"],
      csharp:["أساسيات البرمجة وتطوير التطبيقات","Programming and app development"]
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
