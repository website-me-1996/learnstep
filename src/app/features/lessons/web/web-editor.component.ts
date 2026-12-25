import { RunBenefitComponent, RunBenefitContext } from "../run-benefit.component";
import { LessonAgentGuideComponent } from "../lesson-agent-guide.component";
import { Attempt, AttemptCoachComponent } from "../attempt-coach.component";
import { GhostTypingPadComponent } from "../focus/ghost-typing-pad.component";
import { playHarmonicRewardChime } from "../../../core/focus-ai";
import { FocusAiService } from "../../../core/services/focus-ai.service";
import { LocalTutorService } from "../../../core/services/local-tutor.service";
import { CurriculumLocaleService } from "../../../core/services/curriculum-locale.service";
import { LearningFeedbackService } from "../../../core/services/learning-feedback.service";
import { WebPhase, webPosition } from "../../../shared/models/web-progress";
import { Comparison, compareWeb, experimentValid, webTasks } from "./web-check";
import { HttpClient } from "@angular/common/http";
import { Router } from "@angular/router";
import { CurriculumDataService } from "../../../core/services/curriculum-data.service";
import { computed, effect, AfterViewInit, HostListener, Component, ElementRef, Injector, OnDestroy, ViewChild, inject, input, signal } from "@angular/core";
import { basicSetup, EditorView } from "codemirror";
import { html } from "@codemirror/lang-html";
import { css } from "@codemirror/lang-css";
import { javascript } from "@codemirror/lang-javascript";
import { AppearancePreferencesService } from "../../../core/services/appearance-preferences.service";
import { ConfirmationService } from "../../../core/services/confirmation.service";
import { LEARNER_STORAGE, LearnerStorageService } from "../../../core/services/learner-storage.service";
import { LearnerActivityService } from "../../../core/services/learner-activity.service";
import { CourseLesson } from "../../../shared/models/curriculum";
import { previewDocument } from "./web-preview";

@Component({
  imports: [AttemptCoachComponent, GhostTypingPadComponent, LessonAgentGuideComponent, RunBenefitComponent],
  selector: "learnstep-web-editor",
  templateUrl: "./web-editor.component.html",
  styleUrl: "./web-editor.component.css"
})
export class WebEditorComponent implements AfterViewInit, OnDestroy {
  readonly failedAttempt = signal<Attempt | null>(null);
  @ViewChild("host") host!: ElementRef<HTMLElement>;
  @ViewChild("preview") frame!: ElementRef<HTMLIFrameElement>;
  readonly a = inject(AppearancePreferencesService);
  readonly focusAi = inject(FocusAiService);
  private readonly confirmation = inject(ConfirmationService);
  private readonly reader = inject(LearnerStorageService);
  private readonly rawStorage = inject(LEARNER_STORAGE, { optional: true }) as Storage | null;
  private readonly activities = inject(LearnerActivityService);
  private readonly http = inject(HttpClient, { optional: true });
  private readonly router = inject(Router, { optional: true });
  private readonly injector = inject(Injector);
  readonly nextLesson = signal<{ id: string; title: string } | null>(null);
  readonly lesson = input.required<CourseLesson>();
  readonly track = input.required<string>();
  readonly feedback = signal("");
  readonly runBenefit = signal<RunBenefitContext | null>(null);
  readonly blocked = signal(false);
  readonly saving = signal(false);
  readonly visible = signal(false);
  readonly pane = signal<"code" | "preview">("code");
  private editor!: EditorView;
  private learner = "";
  private previous?: string;
  private autoSaveTimer?: ReturnType<typeof setTimeout>;
  private suppressAutoSave = false;

  private draftStorage(): Storage | null {
    if (this.rawStorage) return this.rawStorage;
    try { return globalThis.localStorage ?? null; } catch { return null; }
  }

  private autoDraftKey(pos = this.position()): string {
    return `ls-autosave-draft:web:${this.learner || "default"}:${this.lesson().id}:${pos.phase}:${pos.phase === "edit" ? pos.index : 0}`;
  }

  private readAutoDraft(key = this.autoDraftKey()): string | null {
    try {
      const value = this.draftStorage()?.getItem(key);
      return typeof value === "string" ? value : null;
    } catch { return null; }
  }

  private writeAutoDraft(key: string, code: string): void {
    try { this.draftStorage()?.setItem(key, code); } catch { /* ignore storage quota errors */ }
  }

  private clearAutoDraft(key = this.autoDraftKey()): void {
    try { this.draftStorage()?.removeItem(key); } catch { /* ignore */ }
  }

  get originalStepCode(): string {
    const { phase } = this.position();
    if (phase === "edit") return this.task()?.before ?? this.lesson().code ?? "";
    if (phase === "experiment") return this.experiment || this.tasks().at(-1)?.target || this.lesson().code || "";
    if (phase === "repair") return this.lesson().bugRepair?.brokenCode ?? this.lesson().code ?? "";
    return this.lesson().code ?? "";
  }

  async resetStepCode(): Promise<void> {
    if (!this.editor || this.checking() || this.saving()) return;
    const confirmed = await this.confirmation.ask(
      this.a.text("إعادة الكود الأصلي؟", "Reset to original code?"),
      this.a.text("سيتم استبدال تعديلاتك في هذه الخطوة بالكود الأصلي للخطوة.", "Your edits in this step will be replaced with the step's original starter code."),
      this.a.text("إعادة الكود الأصلي", "Reset code")
    );
    if (!confirmed || this.destroyed) return;
    clearTimeout(this.autoSaveTimer);
    clearTimeout(this.previewTimer);
    this.clearAutoDraft();
    const original = this.originalStepCode;
    this.suppressAutoSave = true;
    try {
      this.editor.dispatch({ changes: { from: 0, to: this.editor.state.doc.length, insert: original } });
    } finally {
      this.suppressAutoSave = false;
    }
    this.error.set(null);
    this.failedAttempt.set(null);
    this.runBenefit.set(null);
    this.feedback.set(this.a.text("تمت استعادة الكود الأصلي للخطوة", "Original step code restored"));
    this.editor.focus();
  }

  hasChanges() {
    const saved = (this.previous ?? this.lesson().code ?? "").replace(/\r\n?/g, "\n");
    return !!this.editor && this.editor.state.doc.toString() !== saved;
  }

  @HostListener("window:beforeunload", ["$event"])
  protectReload(event: BeforeUnloadEvent) {
    if (this.hasChanges()) {
      event.preventDefault();
      event.returnValue = true;
    }
  }


  private readonly locale = inject(CurriculumLocaleService);
  private readonly rewards = inject(LearningFeedbackService);
  private readonly tutor = inject(LocalTutorService);
  readonly tasks = computed(() => webTasks(this.lesson()));
  readonly position = signal({ phase: "edit" as WebPhase, index: 0, offset: 0 });
  readonly task = computed(() => this.tasks()[this.position().index]);
  readonly detail = signal(0);
  readonly error = signal<Comparison | null>(null);
  readonly showSolution = signal(false);
  readonly checking = signal(false);
  readonly available = computed(() => !!this.lesson().bugRepair && this.tasks().length === 3 && this.tasks().every(Boolean));
  readonly activeStep = computed(() => Math.min(this.position().index, Math.max(0, this.lesson().steps.length - 1)));
  private static readonly PHASE_ORDER: readonly WebPhase[] = ["edit", "experiment", "diagnose", "repair", "project", "complete"];
  phaseState(stage: WebPhase): "done" | "current" | "upcoming" {
    const currentIdx = WebEditorComponent.PHASE_ORDER.indexOf(this.position().phase);
    const stageIdx = WebEditorComponent.PHASE_ORDER.indexOf(stage);
    return currentIdx > stageIdx ? "done" : currentIdx === stageIdx ? "current" : "upcoming";
  }
  private experiment = "";
  private attempts = 0;

  constructor() {
    effect(() => {
      const enabled = this.focusAi.ghostEnabled();
      this.position();
      if (enabled && this.editor) {
        this.focusAi.updateGhostMatch(this.editor.state.doc.toString(), this.solution ?? "");
      }
    });
    effect(onCleanup => {
      const track = this.track();
      const lessonId = this.lesson().id;
      this.nextLesson.set(null);
      if (!this.http) return;
      const sub = this.injector.get(CurriculumDataService).loadCourse(track).subscribe({
        next: course => {
          const idx = course.lessons.findIndex(item => item.id === lessonId);
          const next = idx >= 0 ? course.lessons[idx + 1] : undefined;
          this.nextLesson.set(next ? { id: next.id, title: next.title } : null);
        },
        error: () => this.nextLesson.set(null)
      });
      onCleanup(() => sub.unsubscribe());
    });
  }

  get nextLessonRoute(): readonly string[] {
    const next = this.nextLesson();
    return next ? ["/learning-paths", this.track(), next.id] : ["/learning-paths", this.track()];
  }

  get nextLessonHref(): string {
    return "/" + this.nextLessonRoute.map(part => encodeURIComponent(part)).join("/");
  }

  goNext(event: Event): void {
    if (this.router) {
      event.preventDefault();
      void this.router.navigate(this.nextLessonRoute);
    }
  }

  translate(text: string) { return this.locale.translate(this.track(), text); }

  private record(passed: boolean, errorType?: string, stage?: number) {
    const { phase, index } = this.position();
    return this.rewards.record(this.learner, this.track(), {
      lessonId: this.lesson().legacyId!, lessonIndex: Number(this.lesson().legacyId!.split(":")[1]),
      publicConcept: this.lesson().title, stepId: phase === "edit" ? "edit-" + index : phase, activity: phase, line: this.error()?.line
    }, passed, errorType, stage);
  }

  hint() {
    this.detail.update(v => v + 1);
    if (!this.blocked() && this.record(false, undefined, this.detail()) === "failed") {
      this.feedback.set(this.a.text("تعذّر تسجيل التلميح", "Could not log hint"));
    }
  }

  get solution() {
    return this.position().phase === "repair" ? this.lesson().bugRepair?.fixedCode : this.task()?.target;
  }

  private observed(): [string, string] {
    const e = this.error();
    if (!e) return [this.feedback(), this.feedback()];
    const ar = "السطر " + e.line + " · ", en = "Line " + e.line + " · ";
    if (e.kind === "syntax") return [ar + "راجع الصياغة قرب " + (e.found || "نهاية السطر"), en + "Check syntax near " + (e.found || "the end of the line")];
    if (e.kind === "unchanged") return [ar + "التعديل المطلوب لم يحدث.", en + "The requested edit is missing."];
    if (e.found) { const field = e.found.split("=")[0]; return [ar + "راجع " + e.found + (field !== e.found ? " داخل الخاصية " + field : ""), en + "Check " + e.found + (field !== e.found ? " in attribute " + field : "")]; }
    const missing = /^([\w:-]+)=/.exec(e.expected)?.[1];
    if (missing) return [ar + "الخاصية " + missing + " ناقصة من الوسم.", en + "The " + missing + " attribute is missing from the tag."];
    return [ar + "جزء من التعديل ناقص.", en + "Part of the edit is missing."];
  }
  get diagnostic() {
    const e = this.error();
    if (!e) return "";
    const line = this.a.text("السطر ", "Line ") + e.line;
    if (e.kind === "empty") return this.a.text("اكتب محاولتك أولًا", "Enter your attempt first");
    if (e.kind === "limit") return this.a.text("الحد ٣٠ ألف حرف", "Limit: 30,000 characters");
    if (e.kind === "unchanged") return line + this.a.text(" · التعديل المطلوب لسه ما اتعملش", " · The requested change is still missing");
    if (e.kind === "syntax") return line + this.a.text(" · راجع الصياغة قرب ", " · Check the syntax near ") + (e.found || this.a.text("نهاية السطر", "the end of the line"));
    const actual = e.found ? this.a.text(" · راجع «", " · Check “") + e.found + this.a.text("»", "”") : this.a.text(" · جزء ناقص", " · A part is missing");
    return line + actual + (this.attempts >= 2 && e.expected ? this.a.text(" · المتوقع هنا «", " · Expected here “") + e.expected + this.a.text("»", "”") : "");
  }

  async check(choice?: number) {
    if (!this.available() || this.blocked() || this.checking() || this.saving()) return;
    const lesson = this.lesson();
    const repair = lesson.bugRepair!;
    const { phase, index } = this.position();
    if (phase === "complete") return;
    const task = this.task();
    const code = this.editor.state.doc.toString();
    this.error.set(null); this.failedAttempt.set(null);
    this.feedback.set("");
    let failure = "";
    if (phase === "edit" || phase === "repair") {
      const language = phase === "repair" ? (/^\s*</.test(repair.fixedCode) ? "html" : this.track() === "html" ? "css" : this.track()) : this.track();
      const before = phase === "repair" ? repair.brokenCode : task!.before;
      const preserveComments = ["html-11-comments", "css-05-comments", "js-06-js-comments"].includes(lesson.id) ||
        /<!--|\/\*|\/\//.test(`${before}\n${this.solution!}`);
      const result = compareWeb(language, code, before, this.solution!, preserveComments);
      if (!result.ok) {
        this.attempts++;
        this.error.set(result);
        const doc = this.editor.state.doc;
        this.editor.dispatch({ effects: EditorView.scrollIntoView(doc.line(Math.min(doc.lines, result.line)).from, { y: "center" }) });
        failure = result.kind;
      }
    } else if (phase === "experiment" && !experimentValid(this.track(), code, this.experiment, lesson.code!)) {
      failure = "unchanged";
      this.feedback.set(this.a.text("غيّر قيمة أو نصًا من اختيارك وراجع الصياغة. المسافات وحدها مش كفاية.", "Change a value or some text and check syntax. Whitespace alone does not count."));
    } else if (phase === "diagnose" && choice !== repair.correctOptionIndex) {
      failure = "concept";
      this.feedback.set(this.a.text("راجع السطر المعطوب واختر سببًا آخر.", "Inspect the broken code and try another cause."));
    }
    if (failure) {
      this.pane.set("code");
      const line = this.error()?.line;
      const taskLabel = phase === "edit" ? task!.step.instruction : phase === "experiment" ? lesson.title : repair.question;
      const attemptKey = `${lesson.id}:${phase}:${phase === "edit" ? index : 0}`;
      if (failure !== "empty" && failure !== "limit") this.failedAttempt.set({
        profile: this.learner, track: this.track(), kind: failure, line,
        task: taskLabel, attemptKey,
        observed: this.observed(),
        excerpt: line ? this.editor.state.doc.line(Math.min(line, this.editor.state.doc.lines)).text : "",
        userCode: code,
        beforeCode: phase === "edit" ? (task?.before ?? this.previous ?? lesson.code ?? "") : (this.previous ?? ""),
        targetCode: phase === "edit" ? (task?.target ?? "") : phase === "diagnose" ? (lesson.code ?? "") : "",
        stepFrom: phase === "edit" ? task?.step.from : undefined,
        stepTo: phase === "edit" ? task?.step.to : undefined
      });
      this.focusAi.onFailedAttempt(code, {
        id: lesson.id,
        trackKey: this.track(),
        title: lesson.title,
        task: taskLabel,
        syntaxBlueprint: this.solution ?? ""
      });
      this.tutor.noteAttemptResult(this.learner, this.track(), taskLabel, false, attemptKey);
      if (this.record(false, failure) === "failed") this.feedback.update(v => v + this.a.text(" تعذّر تسجيل المحاولة.", " Attempt could not be recorded."));
      return;
    }
    this.checking.set(true);
    const result = await this.activities.advanceWeb(this.learner, lesson, index, this.previous, code);
    this.checking.set(false);
    if (this.destroyed) return;
    if (result !== "saved") {
      this.feedback.set(result === "partial" ? this.a.text("الحفظ غير مكتمل. راجع بياناتك.", "Partial save. Check your records.") :
        this.a.text("تعذّر حفظ الخطوة. انسخ الكود وراجع الملف ثم أعد التحميل.", "Could not save this step. Copy the code, check the profile and reload."));
      return;
    }
    this.runBenefit.set(null);
    this.pane.set("code");
    this.visible.set(false);
    const reward = phase === "project" ? null : this.record(true);
    playHarmonicRewardChime(phase === "project", this.focusAi.sensoryEnabled());
    const passedTaskLabel = phase === "edit" ? task!.step.instruction : phase === "experiment" ? lesson.title : repair.question;
    const passedAttemptKey = `${lesson.id}:${phase}:${phase === "edit" ? index : 0}`;
    this.tutor.noteAttemptResult(this.learner, this.track(), passedTaskLabel, true, passedAttemptKey);
    clearTimeout(this.autoSaveTimer);
    this.clearAutoDraft(this.autoDraftKey());
    this.attempts = 0;
    this.detail.set(0);
    this.showSolution.set(false);
    if (phase !== "project") this.previous = phase === "diagnose" ? repair.brokenCode : code;
    if (phase === "edit" && index + 1 === lesson.steps.length) this.experiment = code;
    const state = this.reader.read("growth", this.learner);
    if (!state.ok || !state.value) { this.blocked.set(true); return; }
    const nextPos = webPosition(state.value as Record<string, unknown>, lesson);
    this.position.set(nextPos);
    let restoredDraft = false;
    if (phase === "diagnose") {
      const repairDraft = this.readAutoDraft(this.autoDraftKey(nextPos));
      restoredDraft = repairDraft !== null && repairDraft !== repair.brokenCode;
      this.suppressAutoSave = true;
      try {
        this.editor.dispatch({ changes: { from: 0, to: this.editor.state.doc.length, insert: repairDraft ?? repair.brokenCode } });
      } finally {
        this.suppressAutoSave = false;
      }
      this.visible.set(false);
    }
    this.feedback.set(phase === "project" ? this.a.text("اكتمل الدرس واتحفظت تجربتك في المشروع.", "Lesson complete. Experiment added to your project.") :
      reward === "failed" ? this.a.text("الخطوة اتحفظت لكن تعذّر تسجيل المكافأة.", "Step saved, but reward recording failed.") :
        reward === "star" ? this.a.text("إجابة صحيحة · نجمة جديدة", "Correct · Star earned") :
          restoredDraft ? this.a.text("تمت استعادة مسودتك تلقائيًا", "Draft restored automatically") :
            this.a.text("تم حفظ الخطوة", "Step saved"));
  }
  private destroyed = false;

  ngAfterViewInit() {
    const active = this.reader.activeProfile();
    const id = this.lesson().legacyId;
    if (active.ok && id && id.startsWith(this.track() + ":")) {
      this.learner = active.value.profile.id;
      const stored = this.reader.read("growth", this.learner);
      if (stored.ok && (stored.value === null || (typeof stored.value === "object" && !Array.isArray(stored.value)))) {
        const raw = (stored.value ?? {}) as Record<string, unknown>;
        this.position.set(webPosition(raw, this.lesson()));
        const experiment = (raw["experimentCodes"] as Record<string, unknown> | undefined)?.[id];
        this.experiment = typeof experiment === "string" ? experiment : this.tasks().at(-1)?.target ?? "";
        const drafts = raw["drafts"] as Record<string, unknown> | undefined;
        const draft = drafts?.[id];
        const base = (raw["baseCodes"] as Record<string, unknown> | undefined)?.[id];
        if (typeof draft === "string") this.previous = draft;
        if ((base !== undefined && base !== this.lesson().code) || (draft !== undefined && typeof draft !== "string")) this.blocked.set(true);
      } else this.blocked.set(true);
    } else this.blocked.set(true);

    const baselineDoc = this.previous ?? this.lesson().code ?? "";
    const autoDraft = !this.blocked() && this.position().phase !== "complete" && this.position().phase !== "diagnose"
      ? this.readAutoDraft()
      : null;
    const initialDoc = autoDraft ?? baselineDoc;
    if (autoDraft !== null && autoDraft !== baselineDoc) {
      this.feedback.set(this.a.text("تمت استعادة مسودتك تلقائيًا", "Draft restored automatically"));
    }

    this.editor = new EditorView({
      parent: this.host.nativeElement,
      doc: initialDoc,
      extensions: [basicSetup, EditorView.lineWrapping, this.track() === "html" ? html() : this.track() === "css" ? css() : javascript(),
        EditorView.domEventHandlers({
          keydown: event => {
            if ((event.ctrlKey || event.metaKey) && event.key === "Enter") {
              event.preventDefault();
              this.run();
              return true;
            }
            return false;
          }
        }),
        EditorView.contentAttributes.of({ "aria-label": this.a.text("محرر الكود", "Code editor"), dir: "ltr" }),
        EditorView.theme({
          "&": { maxHeight: "26rem" },
          ".cm-scroller": { overflow: "auto" },
          ".cm-activeLine": { backgroundColor: "var(--app-soft)", boxShadow: "inset 3px 0 var(--app-accent)" },
          ".cm-content": { fontSize: "max(16px, 1rem)", lineHeight: "1.65" }
        }),
        EditorView.updateListener.of(update => {
          if (update.docChanged) {
            if (this.suppressAutoSave) return;
            let inserted = 0;
            let deleted = 0;
            update.changes.iterChanges((fromA, toA, _fromB, _toB, insertedText) => {
              deleted += toA - fromA;
              inserted += insertedText.length;
            });
            this.focusAi.recordEditorDelta(inserted, deleted);
            if (this.focusAi.ghostEnabled()) {
              this.focusAi.updateGhostMatch(update.state.doc.toString(), this.solution ?? "");
            }
            this.runBenefit.set(null);
            if (this.live()) {
              clearTimeout(this.previewTimer);
              this.previewTimer = setTimeout(() => this.run(false), 300);
            }
            this.error.set(null); this.failedAttempt.set(null);
            this.feedback.set(this.a.text("تغييرات غير محفوظة", "Unsaved changes"));
            clearTimeout(this.autoSaveTimer);
            const draftKey = this.autoDraftKey();
            this.autoSaveTimer = setTimeout(() => {
              if (this.destroyed || this.blocked()) return;
              this.writeAutoDraft(draftKey, this.editor.state.doc.toString());
              this.feedback.set(this.a.text("تم حفظ المسودة تلقائيًا", "Draft auto-saved"));
            }, 2000);
          }
        })]
    });
  }

  readonly live = signal(false);
  private previewTimer?: ReturnType<typeof setTimeout>;
  readonly symbols = computed(() => this.track() === "html" ? ["<", ">", "/", "=", '"'] :
    this.track() === "css" ? ["{", "}", ":", ";", "#", "."] : ["(", ")", "{", "}", "=", ";", '"']);
  insert(symbol: string) {
    if (this.checking() || this.saving()) return;
    this.editor.dispatch(this.editor.state.replaceSelection(symbol));
    this.editor.focus();
  }
  applyGhostCode(code: string) {
    if (!this.editor || this.checking() || this.saving()) return;
    this.editor.dispatch({ changes: { from: 0, to: this.editor.state.doc.length, insert: code } });
    this.editor.focus();
  }
  setLive(value: boolean) {
    clearTimeout(this.previewTimer);
    this.live.set(value && this.track() !== "js");
    if (this.live()) this.run(false);
  }
  run(explain = true) {
    const code = this.editor.state.doc.toString();
    if (code.length > 30000) { this.runBenefit.set(null); this.feedback.set(this.a.text("الحد ٣٠ ألف حرف", "Limit: 30,000 characters")); return; }
    // The static sandbox never grants same-origin privileges. Only the JS frame permits scripts.
    this.frame.nativeElement.srcdoc = previewDocument(this.track(), code, this.a.locale() === "en");
    this.visible.set(true);
    if (explain) {
      clearTimeout(this.previewTimer);
      this.pane.set("preview");
      const lesson = this.lesson(), task = this.task()?.step?.instruction || lesson.title;
      this.runBenefit.set(code.trim() ? {
        track: this.track(), concept: lesson.title, task,
        lessonFact: lesson.whyUse || lesson.summary || lesson.concept || "",
        conceptEn: this.translate(lesson.title), submission: code.slice(0, 4000)
      } : null);
    }
  }

  async save() {
    if (this.blocked() || this.saving()) return;
    const code = this.editor.state.doc.toString();
    this.saving.set(true);
    const result = await this.activities.saveDraft(this.learner, this.lesson().legacyId!, this.lesson().code ?? "", this.previous, code);
    this.saving.set(false);
    if (result === "saved") {
      this.previous = code;
      clearTimeout(this.autoSaveTimer);
      this.clearAutoDraft();
      if (this.editor.state.doc.toString() === code) this.feedback.set(this.a.text("تم حفظ المسودة على الجهاز", "Draft saved locally"));
    } else this.feedback.set(this.a.text("تعذّر الحفظ. انسخ تعديلاتك وراجع الملف والتخزين.", "Save failed. Copy your edits and check profile and storage."));
  }
  ngOnDestroy() { this.destroyed = true; clearTimeout(this.previewTimer); clearTimeout(this.autoSaveTimer); this.editor?.destroy(); }
}
