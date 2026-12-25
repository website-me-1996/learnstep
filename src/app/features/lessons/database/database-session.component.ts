import {RunBenefitComponent,RunBenefitContext} from "../run-benefit.component";
import {LessonAgentGuideComponent} from "../lesson-agent-guide.component";
import { Attempt, AttemptCoachComponent } from "../attempt-coach.component";
import { GhostTypingPadComponent } from "../focus/ghost-typing-pad.component";
import { FocusAiService } from "../../../core/services/focus-ai.service";
import { playHarmonicRewardChime } from "../../../core/focus-ai";
import { LocalTutorService } from "../../../core/services/local-tutor.service";
import { LearnerActivityService } from "../../../core/services/learner-activity.service";
import { lessonComplete } from "../../../shared/models/web-progress";
import { LearningFeedbackService } from "../../../core/services/learning-feedback.service";
import { HttpClient } from "@angular/common/http";
import { Router } from "@angular/router";
import { CurriculumDataService } from "../../../core/services/curriculum-data.service";
import { Component, Injector, OnDestroy, OnInit, effect, inject, input, signal } from "@angular/core";
import { NgTemplateOutlet } from "@angular/common";
import { AppearancePreferencesService } from "../../../core/services/appearance-preferences.service";
import { LearnerStorageService, LEARNER_STORAGE } from "../../../core/services/learner-storage.service";
import { CurriculumLocaleService } from "../../../core/services/curriculum-locale.service";
import { CourseLesson } from "../../../shared/models/curriculum";
import { createPracticeRunners } from "../../practice/engine/practice-runners";
import { prepareDatabaseLesson, evaluateDatabaseSql } from "./engine/database-lesson-plan";
import { databaseLessonVerification, databaseVisualRecord, databaseResultDraft, evaluateDatabaseAnswer, evaluateDatabaseQuiz, areAllSceneQuizzesSolved } from "./database-lesson-answer";
import { FlowDiagramNode, Label, Outcome, Plan, SceneQuiz, Session, Table, VisualFlowDiagram } from "./database-types";

@Component({
  selector:"learnstep-db-session",
  imports:[AttemptCoachComponent,GhostTypingPadComponent,NgTemplateOutlet,LessonAgentGuideComponent,RunBenefitComponent],
  templateUrl:"./database-session.component.html",
  styleUrl:"./database-session.component.css"
})
export class DatabaseSessionComponent implements OnInit, OnDestroy {
  readonly runBenefit=signal<RunBenefitContext|null>(null);
  readonly failedAttempt=signal<Attempt|null>(null);
  readonly lesson = input.required<CourseLesson>();
  readonly order = input.required<number>();
  readonly a = inject(AppearancePreferencesService);
  private readonly locale=inject(CurriculumLocaleService);
  private readonly rewards = inject(LearningFeedbackService);
  private readonly tutor = inject(LocalTutorService);
  readonly focusAi = inject(FocusAiService);
  private readonly actions = inject(LearnerActivityService);
  private readonly http = inject(HttpClient, { optional: true });
  private readonly router = inject(Router, { optional: true });
  private readonly injector = inject(Injector);
  readonly nextLesson = signal<{ id: string; title: string } | null>(null);
  readonly completed = signal(false);
  readonly rewardError = signal(false);
  private readonly profiles = inject(LearnerStorageService);
  private readonly store = inject(LEARNER_STORAGE) as Storage | null;
  private readonly active = this.profiles.activeProfile();
  private readonly learner = this.active.ok ? this.active.value.profile.id : "";
  private readonly runners = createPracticeRunners(undefined, () =>
    new Worker(new URL("../../practice/practice-sqlite-worker.angular.js", import.meta.url), { type: "module" }));
  private controller?: AbortController;
  private disposed = false;
  private key = "";
  private prior: string | null = null;
  private raw: Record<string,unknown> = {};
  readonly plan = signal<Plan | null>(null);
  readonly failed = signal(false);
  readonly storageError = signal(false);
  readonly busy = signal(false);
  readonly feedback = signal("");
  readonly result = signal<Table | null>(null);
  readonly hint = signal(0);
  session!: Session;

  constructor() {
    effect(() => {
      if (this.focusAi.ghostEnabled() && this.plan()) {
        this.focusAi.updateGhostMatch(this.answer?.draft ?? "", this.ghostTarget);
      }
    });
    effect(onCleanup => {
      const lessonId = this.lesson().id;
      this.nextLesson.set(null);
      if (!this.http) return;
      const sub = this.injector.get(CurriculumDataService).loadCourse("database").subscribe({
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
    return next ? ["/learning-paths", "database", next.id] : ["/learning-paths", "database"];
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

  translateTitle(title: string): string {
    return this.locale.translate("database", title);
  }

  get ghostTarget(): string {
    return (this.scene?.kind === "sql" ? (this.plan()?.binding?.sql || this.lesson().code || "") : "").trim();
  }

  async ngOnInit() {
    try {
      const plan = await prepareDatabaseLesson({...this.lesson(), order:this.order()},this.runners.sql);
      if (this.disposed) return;
      if (!plan?.scenes.length) { this.failed.set(true); return; }
      this.key = "learnstep-db-visual-v1:" + this.learner + ":" + this.lesson().id;
      try {
        if (!this.learner || !this.store) throw new Error("Unavailable profile");
        this.prior = this.store.getItem(this.key);
        if (this.prior !== null) {
          const saved = JSON.parse(this.prior);
          if (!saved || saved.revision !== plan.revision || !saved.answers || typeof saved.answers !== "object" || Array.isArray(saved.answers)) throw new Error("Invalid session");
          this.raw = saved;
        }
      } catch { this.storageError.set(true); }
      const growth=this.profiles.read("growth",this.learner);
      if (growth.ok && growth.value && typeof growth.value==="object") {
        this.completed.set(lessonComplete(growth.value as Record<string,unknown>,this.lesson().legacyId!));
      }
      this.session = databaseVisualRecord(plan,this.raw);
      this.plan.set(plan);
    } catch { if (!this.disposed) this.failed.set(true); }
  }

  get verification() { return databaseLessonVerification(this.plan()!,this.session); }

  review() {
    const first=this.verification.firstUnverifiedIndex;
    if (first>=0 && first<this.session.cursor) this.move(first-this.session.cursor);
  }

  async finish() {
    const plan=this.plan();
    if (!plan || this.busy() || this.storageError() || this.completed() || !this.verification.verified ||
        this.session.cursor!==plan.scenes.length-1 || !this.prior) return;
    this.busy.set(true);
    const result=await this.actions.completeDatabase(this.learner,this.lesson(),plan.revision,plan.scenes.map(s=>s.id),this.prior);
    this.busy.set(false);
    if (result==="saved" || result==="duplicate") {
      this.completed.set(true);
      this.feedback.set(this.a.text("اكتمل الدرس واتسجّل في تقدمك","Lesson completion recorded"));
    } else {
      this.feedback.set(result==="partial" ? this.a.text("الحفظ غير مكتمل. راجع سجلك.","Partial save. Check progress.") :
        this.a.text("تعذّر تسجيل الإكمال. راجع التخزين والملف النشط.","Could not save completion. Check storage and the active profile."));
    }
  }

  save() {
    if (this.storageError() || this.disposed) return;
    try {
      const active = this.profiles.activeProfile();
      if (!active.ok || active.value.profile.id !== this.learner || !this.store || this.store.getItem(this.key) !== this.prior) throw new Error("Changed session");
      const answers = {...(this.raw["answers"] as Record<string,object> | undefined)};
      for (const [id,value] of Object.entries(this.session.answers)) answers[id] = {...answers[id],...value};
      const serialized = JSON.stringify({...this.raw,...this.session,answers});
      this.store.setItem(this.key,serialized);
      this.prior = serialized;
    } catch { this.storageError.set(true); }
  }

  get scene() { return this.plan()!.scenes[this.session.cursor]; }
  get answer() { return this.session.answers[this.scene.id]; }
  get done() { return this.answer.state === "correct"; }
  get draft() { return databaseResultDraft(this.scene,this.answer); }

  label(v: Label | undefined): string {
    if (v === "الناتج") return this.a.text("الناتج","Result");
    return Array.isArray(v) ? this.a.text(v[0],v[1]) : v === null ? "NULL" : String(v ?? "");
  }
  marked(table: Table,row: number,col: number) {
    return table.marks?.some(([r,c])=> r===row && c===table.columns[col]);
  }
  missing(table: Table,row: number,col: number) {
    return table.empty?.some(([r,c])=> r===row && c===col);
  }
  edit(value: string) {
    this.runBenefit.set(null);
    this.answer.draft = value;
    this.feedback.set(""); this.failedAttempt.set(null); this.hint.set(0);
    this.result.set(null);
    this.save();
    if (this.focusAi.ghostEnabled() && this.ghostTarget) {
      this.focusAi.updateGhostMatch(value, this.ghostTarget);
    }
  }
  move(offset: number) {
    const next = this.session.cursor + offset;
    if (this.busy() || next < 0 || next >= this.plan()!.scenes.length || (offset > 0 && !this.done)) return;
    this.session.cursor = next;
    this.runBenefit.set(null);
    this.feedback.set(""); this.failedAttempt.set(null);
    this.hint.set(0);
    this.result.set(null);
    this.save();
    if (this.focusAi.ghostEnabled() && this.ghostTarget) {
      this.focusAi.updateGhostMatch(this.answer.draft ?? "", this.ghostTarget);
    }
  }
  private record(outcome?: Outcome, stage?: number) {
    if (this.storageError()) return;
    const result = this.rewards.database(this.learner,{
      lessonId:this.lesson().legacyId ?? "", lessonIndex:this.order(), publicConcept:this.lesson().title,
      stepId:"visual-" + this.scene.id, activity:this.scene.kind
    },outcome?.status === "correct",outcome?.errorType,stage);
    if (result === "failed") this.rewardError.set(true);
    if (result === "star") this.feedback.set(this.a.text("إجابة صحيحة · نجمة جديدة","Correct · Star earned"));
  }
  showHint(stage:number) {
    this.hint.set(stage);
    this.record(undefined,stage);
  }
  quizChoice(quizId: string): number | undefined {
    return this.answer.quizChoices?.[quizId];
  }
  isQuizSolved(quiz: SceneQuiz): boolean {
    return this.quizChoice(quiz.id) === quiz.correct;
  }
  solvedQuizCount(): number {
    const quizzes = this.scene.quizzes ?? [];
    return quizzes.filter(q => this.isQuizSolved(q)).length;
  }
  diagramNode(diag: VisualFlowDiagram, id: string): FlowDiagramNode | undefined {
    return diag.nodes.find(node => node.id === id);
  }
  diagramGroupNodes(diag: VisualFlowDiagram, groupId: string): FlowDiagramNode[] {
    return diag.nodes.filter(node => node.groupId === groupId);
  }
  diagramGroupEdges(diag: VisualFlowDiagram, groupId: string) {
    return diag.edges.filter(edge => edge.groupId === groupId);
  }
  diagramNodeLabel(diag: VisualFlowDiagram, id: string): string {
    const node = this.diagramNode(diag, id);
    return node ? node.lines[0] || id : id;
  }
  diagramArrowGlyph(arrow: "-->" | "<-->" | "---", direction: "LR" | "TD"): string {
    if (arrow === "---") return direction === "LR" ? "—" : "│";
    if (arrow === "<-->") return direction === "LR" ? "⇄" : "⇅";
    return direction === "LR" ? "→" : "↓";
  }
  checkQuiz(quizIndex: number, optionIndex: number): void {
    const quiz = this.scene.quizzes?.[quizIndex];
    if (!quiz || this.busy()) return;
    const prevChoices = this.answer.quizChoices ?? {};
    const nextChoices = { ...prevChoices, [quiz.id]: optionIndex };
    this.answer.quizChoices = nextChoices;
    this.failedAttempt.set(null);
    const evaluated = evaluateDatabaseQuiz(this.scene, quizIndex, optionIndex);
    const attemptKey = `${this.lesson().id}:${this.scene.id}:${quiz.id}`;
    if (evaluated.correct) {
      const allSolved = areAllSceneQuizzesSolved(this.scene, nextChoices);
      if (allSolved) {
        this.answer.state = "correct";
        playHarmonicRewardChime(this.session.cursor === this.plan()!.scenes.length - 1, this.focusAi.sensoryEnabled());
        this.feedback.set(this.a.text(
          "أحسنت! أجبت عن أسئلة الخطوة بنجاح — يمكنك الانتقال للخطوة التالية.",
          "Great! All questions in this step are solved — you can move to the next step."
        ));
      } else {
        this.answer.state = "";
        this.feedback.set(this.a.text(
          "إجابة صحيحة! أكمل بقية أسئلة الخطوة لفتح الخطوة التالية.",
          "Correct! Answer the remaining question(s) in this step to continue."
        ));
      }
      this.tutor.noteAttemptResult(this.learner, "database", quiz.question, true, attemptKey);
      this.record({ status: "correct" });
    } else {
      this.answer.state = "";
      this.feedback.set(this.a.text(
        "راجع التفسير أسفل السؤال واختر الإجابة الصحيحة للمتابعة.",
        "Review the explanation below the question and pick the right answer to continue."
      ));
      this.failedAttempt.set({
        profile: this.learner,
        track: "database",
        task: quiz.question,
        attemptKey,
        kind: "concept",
        excerpt: quiz.options[optionIndex] ?? "",
        observed: [evaluated.explanation, evaluated.explanation]
      });
      this.tutor.noteAttemptResult(this.learner, "database", quiz.question, false, attemptKey);
      this.record({ status: "retry", errorType: "concept" });
    }
    this.save();
  }
  async check(attempt: number | string) {
    if (this.busy() || this.done || (typeof attempt === "string" && !attempt.trim())) return;
    this.failedAttempt.set(null);
    this.runBenefit.set(null);
    const controller = this.controller = new AbortController();
    this.busy.set(true);
    this.result.set(null);
    try {
      let outcome: Outcome;
      if (this.scene.kind === "sql") {
        const r = await evaluateDatabaseSql(this.plan()!,this.scene,String(attempt),this.runners.sql,controller.signal);
        if (controller.signal.aborted) return;
        outcome = r.code ? {status:"correct"} : {status:"retry",
          errorType:r.diagnostic ? (/no such (column|table)/i.test(r.diagnostic) ? "name" : "syntax") : "output",
          feedback:r.error,diagnostic:r.diagnostic,result:r.result};
      } else outcome = evaluateDatabaseAnswer(this.scene,attempt,this.answer);
      if (outcome.cells) this.answer.cells = outcome.cells;
      if (outcome.shaped) this.answer.shaped = true;
      if (outcome.status === "partial") this.answer.draft = "";
      if (outcome.status === "correct") this.answer.state = "correct";
      this.result.set(outcome.result ?? null);
      const messages: Record<string,string> = {
        correct:this.a.text("إجابة صحيحة","Correct"),
        partial:this.a.text("كمّل الخانة المظلّلة","Complete the highlighted cell"),
        order:this.a.text("راجع ترتيب الصفوف","Review row order"),
        extra:this.a.text("راجع الصف الزائد","Check the extra row")
      };
      this.feedback.set([this.label(outcome.feedback) || messages[outcome.status] || this.label(this.scene.retry || this.scene.hint) || this.a.text("جرّب تاني","Try again"),outcome.diagnostic].filter(Boolean).join(" · "));
      this.save();
      const attemptKey = `${this.lesson().id}:${this.scene.id}`;
      if(outcome.status!=="correct") {
        this.failedAttempt.set({
          profile:this.learner,track:"database",task:this.label(this.scene.prompt),attemptKey,
          kind:outcome.errorType || outcome.status,excerpt:String(attempt),
          userCode:this.scene.kind==="sql" ? String(attempt) : undefined,
          targetCode:this.scene.kind==="sql" && typeof this.lesson().code==="string" ? this.lesson().code : undefined,
          observed:Array.isArray(outcome.feedback)?outcome.feedback:
            outcome.status==="partial"?["كمّل الخانة المظلّلة؛ الخانات السابقة صحيحة.","Complete the highlighted cell; the confirmed cells are correct."]:
            outcome.status==="order"?["الصفوف صحيحة لكن ترتيبها مختلف.","The rows are correct but in the wrong order."]:
            outcome.status==="extra"?["راجع الصف الزائد في محاولتك.","Review the extra row in your attempt."]:[this.feedback(),this.feedback()]
        });
        this.focusAi.onFailedAttempt(String(attempt), {
          id: this.lesson().id,
          trackKey: "database",
          title: this.lesson().title,
          task: this.label(this.scene.prompt),
          syntaxBlueprint: this.ghostTarget
        });
      } else {
        playHarmonicRewardChime(this.session.cursor === this.plan()!.scenes.length - 1, this.focusAi.sensoryEnabled());
      }
      this.tutor.noteAttemptResult(this.learner,"database",this.label(this.scene.prompt),outcome.status==="correct",attemptKey);
      this.record(outcome);
      if(this.scene.kind==="sql" && (outcome.status==="correct" || (outcome.result && !outcome.diagnostic))){
        const lesson=this.lesson();
        this.runBenefit.set({track:"database",concept:lesson.title,conceptEn:this.locale.translate("database",lesson.title),task:this.label(this.scene.prompt),
          lessonFact:lesson.whyUse||lesson.summary||lesson.concept||"",submission:String(attempt).slice(0,4000),
          evidence:outcome.status==="correct"?["نتيجة الاستعلام مطابقة للمطلوب في فحص الدرس.","The query matched the target in the lesson check."]:["الاستعلام أعاد جدولًا مختلفًا عن المطلوب. قارن الصفوف المعروضة بالهدف.","The query returned a different table from the target. Compare the displayed rows with the goal."]});
      }
    } catch {
      if (!controller.signal.aborted) this.feedback.set(this.a.text("تعذّر التحقق. أعد المحاولة.","Check failed. Retry."));
    } finally { if (this.controller === controller) this.busy.set(false); }
  }
  stop() {
    this.runBenefit.set(null);
    this.controller?.abort();
    this.runners.stop();
    this.busy.set(false);
    this.feedback.set(this.a.text("توقف التنفيذ","Execution stopped"));
  }
  ngOnDestroy() { this.disposed = true; this.stop(); }
}
