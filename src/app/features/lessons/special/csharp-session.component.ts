import {RunBenefitComponent,RunBenefitContext} from "../run-benefit.component";
import {LessonAgentGuideComponent} from "../lesson-agent-guide.component";
import { NgTemplateOutlet } from "@angular/common";
import { SourceEditorComponent } from "./source-editor.component";
import { Attempt, AttemptCoachComponent } from "../attempt-coach.component";
import { GhostTypingPadComponent } from "../focus/ghost-typing-pad.component";
import { FocusAiService } from "../../../core/services/focus-ai.service";
import { playHarmonicRewardChime } from "../../../core/focus-ai";
import { LocalTutorService } from "../../../core/services/local-tutor.service";
import { Component, ElementRef, OnDestroy, OnInit, effect, inject, input, signal } from "@angular/core";
import { JsonPipe, KeyValuePipe } from "@angular/common";
import { RouterLink } from "@angular/router";
import { AppearancePreferencesService } from "../../../core/services/appearance-preferences.service";
import { ConfirmationService } from "../../../core/services/confirmation.service";
import { CurriculumLocaleService } from "../../../core/services/curriculum-locale.service";
import { LearningFeedbackService } from "../../../core/services/learning-feedback.service";
import { CourseDocument, CourseLesson } from "../../../shared/models/curriculum";
import { SpecialStorage } from "./special-storage";
import { initialSource, openCsharp } from "./csharp-session";
import { runProgram, Run } from "./csharp-engine/csharp-runtime";
import {checkChallenge} from "./csharp-challenge";
import { DotnetRunner } from "./csharp-engine/csharp-dotnet-client";

@Component({
  selector:"learnstep-csharp",providers:[SpecialStorage],imports:[NgTemplateOutlet,SourceEditorComponent,AttemptCoachComponent,GhostTypingPadComponent,JsonPipe,KeyValuePipe,RouterLink,LessonAgentGuideComponent,RunBenefitComponent],
  templateUrl:"./csharp-session.component.html",styleUrl:"./special.css"
})
export class CsharpSessionComponent implements OnInit,OnDestroy {
  readonly plain=signal(false);
  readonly runBenefit=signal<RunBenefitContext|null>(null);
  readonly failedAttempt=signal<Attempt|null>(null);
  readonly lesson=input.required<CourseLesson>();
  readonly course=input.required<CourseDocument>();
  readonly a=inject(AppearancePreferencesService);
  readonly locale=inject(CurriculumLocaleService);
  private readonly host=inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly confirmation=inject(ConfirmationService);
  private readonly store=inject(SpecialStorage);
  private readonly rewards=inject(LearningFeedbackService);
  private readonly tutor=inject(LocalTutorService);
  readonly focusAi=inject(FocusAiService);
  private readonly onCaptureKeydown=(event:KeyboardEvent)=>{
    if((event.ctrlKey || event.metaKey) && event.key==="Enter" && !this.busy() && this.step && this.step.id!=="diagnose" && this.step.id!=="idea"){
      event.preventDefault();
      event.stopPropagation();
      this.run();
    }
  };
  private previous:string|null=null;
  private data!:ReturnType<typeof openCsharp>;
  private runner?:DotnetRunner;
  private generation=0;
  readonly busy=signal(false);
  readonly message=signal("");
  readonly warning=signal("");
  readonly blocked=signal(false);
  readonly output=signal("");
  readonly hints=signal(0);
  readonly solution=signal(false);
  readonly activeStep=signal(0);
  code="";
  stdin="";
  trace?:Run;
  cursor=-1;
  get r(){return this.data.entry;}
  get step(){return this.lesson().steps[this.r.step];}
  get nextLesson(){return this.course().lessons[this.course().lessons.indexOf(this.lesson())+1];}
  get canAdvance(){return this.step.id==="idea" || this.r.verified[this.step.id]===true;}
  get needsStdin():boolean{
    if(this.step.stdin!==undefined) return true;
    const sources=[this.code,this.lesson().code,this.step.code,this.step.starterCode,this.step.solution];
    return sources.some(src=>typeof src==="string" && /\b(?:ReadLine|ReadKey)\s*\(|\bConsole\.Read\s*\(/.test(src));
  }
  get ghostTarget(): string {
    return (this.step?.solution || this.lesson().code || "").trim();
  }
  get outputDiff(): { actualLines: { text: string; same: boolean }[]; expectedLines: { text: string; same: boolean }[] } | null {
    const rawExpected = this.step?.challenge?.output;
    const rawActual = this.output();
    if (!rawActual || typeof rawExpected !== "string") return null;
    const norm = (s: string) => s.replace(/\r\n?/g, "\n").replace(/\n$/, "");
    const actualNorm = norm(rawActual);
    const expectedNorm = norm(rawExpected);
    if (actualNorm.trim() === expectedNorm.trim()) return null;
    const aArr = actualNorm.split("\n");
    const eArr = expectedNorm.split("\n");
    return {
      actualLines: aArr.map((text, i) => ({ text, same: eArr[i]?.trimEnd() === text.trimEnd() })),
      expectedLines: eArr.map((text, i) => ({ text, same: aArr[i]?.trimEnd() === text.trimEnd() }))
    };
  }
  constructor() {
    effect(() => {
      if (this.focusAi.ghostEnabled() && this.data) {
        this.focusAi.updateGhostMatch(this.code, this.ghostTarget);
      }
    });
  }
  tr(text:string){return this.locale.translate("csharp",text);}

  ngOnInit(){
    this.host.nativeElement.addEventListener("keydown",this.onCaptureKeydown,true);
    try {
      const keys=this.store.current();
      if (!keys || !this.store.storage) throw new Error();
      this.previous=this.store.storage.getItem(keys.csharp);
      this.data=openCsharp(this.previous,this.lesson());
    } catch {
      this.data=openCsharp(null,this.lesson());
      this.blocked.set(true);
      this.warning.set(this.a.text("تعذرت قراءة سجل C#. الحفظ متوقف لحماية بياناتك.","Cannot read C# progress. Saving disabled."));
    }
    this.load();
  }
  load(){
    this.activeStep.set(this.r.step);
    this.code=initialSource(this.lesson(),this.r.step,this.r.drafts);
    this.stdin=this.step.stdin===undefined ? this.r.stdin : this.r.stdinDrafts[this.step.id]??this.step.stdin;
    this.clear();
    this.hints.set(0);
    this.solution.set(false);
  }
  clear(){
    this.runBenefit.set(null);
    this.failedAttempt.set(null);
    this.cursor=-1; this.trace=undefined; this.message.set(""); this.output.set("");
  }
  save(){
    if(this.blocked()) return false;
    try {
      const keys=this.store.current(),store=this.store.storage;
      if (!keys || !store || store.getItem(keys.csharp)!==this.previous) throw new Error();
      const next=this.data.serialize();
      store.setItem(keys.csharp,next);
      this.previous=next;
      this.warning.set(this.store.resume("csharp",this.lesson(),this.r.step) ? "" :
        this.a.text("حُفظ التدريب وتعذّر تحديث رابط الاستئناف.","Exercise saved. Resume link could not update."));
      return true;
    } catch {
      this.warning.set(this.a.text("تعذّر الحفظ. انسخ الكود وراجع الملف النشط والتخزين.","Save failed. Copy your code and check storage and profile."));
      return false;
    }
  }
  edit(value:string,input=false){
    if(this.busy()) return;
    if(input){
      this.stdin=value;
      if(this.step.stdin===undefined) this.r.stdin=value;
      else this.r.stdinDrafts[this.step.id]=value;
    } else this.r.drafts[this.step.id]=this.code=value;
    this.r.verified[this.step.id]=false;
    this.clear();
    this.hints.set(0);
    this.save();
    if (!input && this.focusAi.ghostEnabled()) {
      this.focusAi.updateGhostMatch(value, this.ghostTarget);
    }
  }
  applyGhostCode(snippet:string){
    const trimmed = snippet.trim();
    if (!trimmed || this.code.includes(trimmed)) return;
    const isFullProgram = /\bclass\b|\bMain\s*\(/.test(trimmed) || !this.code.trim();
    const next = isFullProgram ? trimmed : `${this.code.trimEnd()}\n${trimmed}`;
    this.edit(next);
  }
  grade(pass:boolean,kind="output",stage?:number,line?:number){
    const attemptKey = `${this.lesson().id}:${this.step.id}`;
    if(!stage) {
      this.failedAttempt.set(pass ? null : {
        profile:this.store.profile,track:"csharp",kind,line,task:this.step.instruction,attemptKey,
        observed:[this.message(),this.message()],
        excerpt:line ? this.code.split("\n")[line-1] : this.code,
        userCode:this.code
      });
      if(!pass) {
        this.focusAi.onFailedAttempt(this.code, {
          id: this.lesson().id,
          trackKey: "csharp",
          title: this.lesson().title,
          task: this.step.instruction,
          syntaxBlueprint: this.ghostTarget
        });
      } else {
        playHarmonicRewardChime(this.step.id === "transfer", this.focusAi.sensoryEnabled());
      }
    }
    if(!stage) this.tutor.noteAttemptResult(this.store.profile,"csharp",this.step.instruction,pass,attemptKey);
    if(!stage) this.r.verified[this.step.id]=pass;
    if(!this.save() || this.step.id==="trace") return;
    const result=this.rewards.record(this.store.profile,"csharp",{
      lessonId:this.lesson().id,lessonIndex:this.course().lessons.indexOf(this.lesson()),
      stepId:this.step.id,publicConcept:this.lesson().title,activity:this.step.type??this.step.id,line
    },pass,kind,stage);
    if(result==="failed") this.warning.set(this.a.text("تعذّر حفظ التقييم الأسبوعي أو النجمة","Could not save journal or star"));
    if(result==="star") this.message.update(v=>v+this.a.text(" · نجمة جديدة"," · Star earned"));
  }
  hint(){this.hints.update(v=>v+1);this.grade(false,"concept",this.hints());}
  choose(index:number){
    const pass=index===this.step.correct;
    this.message.set(pass ? this.tr(this.step.explanation||this.a.text("صحيح","Correct")) : this.a.text("راجع الكود واختر السبب مرة أخرى.","Check the code and try again."));
    this.grade(pass,"concept");
  }
  private check(){
    const baseline=this.lesson().steps.find(s=>s.id==="edit")?.challenge?.output??null;
    return checkChallenge(this.code,this.step.challenge!,baseline,this.stdin);
  }
  private explainRun(evidence:readonly [string,string]){
    const lesson=this.lesson();
    this.runBenefit.set({track:"csharp",concept:lesson.title,conceptEn:this.tr(lesson.title),task:this.step.instruction,
      lessonFact:lesson.whyUse||lesson.summary||lesson.concept||"",submission:this.code.slice(0,4000),evidence});
  }
  run(single=false){
    if(this.busy()) return;
    this.runBenefit.set(null);
    try {
      this.trace??=runProgram(this.code,{},this.stdin);
      const last=this.trace.trace.length-1;
      this.cursor=single ? Math.min(last,this.cursor+1) : last;
      this.output.set(this.trace.trace[this.cursor]?.output??this.trace.output);
      if(this.cursor<last) return;
      this.explainRun(["وصل التنفيذ لنهاية التتبّع المعروض. قارن الناتج في المحرر بالمطلوب.","The displayed trace reached its end. Compare the editor output with the target."]);
      if(this.step.id==="trace"){
        this.message.set(this.a.text("وصلت لنهاية التنفيذ","Trace complete"));
        this.grade(true);
      } else if(this.step.challenge){
        const check=this.check();
        this.message.set(check.passed ? this.a.text("إجابة صحيحة","Correct") : check.message??this.a.text("راجع الناتج","Review output"));
        this.grade(check.passed,check.error?.code,undefined,check.error?.line);
      }
    } catch(e) {
      this.runBenefit.set(null);
      const error=e as {message:string;line?:number;code?:string};
      this.message.set((error.line?this.a.text("السطر ","Line ")+error.line+" · ":"")+error.message);
      this.grade(false,error.code??"syntax",undefined,error.line);
    }
  }
  async dotnet(){
    if(this.busy()) return;
    const version=++this.generation;
    this.busy.set(true);
    this.clear();
    this.message.set(this.a.text("جارٍ تجهيز .NET محليًا…","Preparing .NET locally…"));
    try{
      this.runner??=new DotnetRunner({onStatus:text=>{if(this.busy()) this.message.set(text);}});
      const result=await this.runner.run(this.code,this.stdin);
      if(version!==this.generation) return;
      this.output.set(result.output??"");
      if(result.ok)this.explainRun(["انتهى تشغيل .NET بنجاح. الناتج الفعلي ظاهر في المحرر؛ ده مش معناه إن الحل مطابق للمطلوب.","The .NET run succeeded. Actual output is in the editor; success does not establish that the answer meets the task."]);
      this.message.set(result.ok ? this.a.text("تم التشغيل. استخدم التحقق لتقييم الإجابة.","Run complete. Use Check for grading.") :
        result.diagnostics?.map(d=>d.id+" · "+d.line+" · "+d.message).join("\n") || result.message || this.a.text("تعذّر التشغيل","Execution failed"));
    } catch(e) { if(version===this.generation) this.message.set((e as Error).message); }
    finally {if(version===this.generation) this.busy.set(false);}
  }
  stop(){this.runBenefit.set(null);this.generation++;this.runner?.stop();this.busy.set(false);this.message.set(this.a.text("توقف التنفيذ","Execution stopped"));}
  move(delta:number){
    if(this.busy() || (delta>0 && !this.canAdvance) || this.r.step+delta<0) return;
    if(this.r.step+delta===this.lesson().steps.length){
      const result=this.check();
      if(!result.passed || !result.result) {this.message.set(result.message??"");return;}
      const old=this.r.artifact,complete=this.r.completed;
      this.r.completed=true;
      this.r.artifact={code:this.code,output:result.result.output.slice(0,16000)};
      if(!this.save()){this.r.completed=complete;this.r.artifact=old;}
      return;
    }
    const prior=this.r.step,furthest=this.r.furthest;
    this.r.step+=delta;
    this.r.furthest=Math.max(this.r.furthest,this.r.step);
    if(!this.save()){this.r.step=prior;this.r.furthest=furthest;return;}
    this.load();
  }
  async resetStepCode():Promise<void>{
    if(this.busy() || !this.step || this.step.id==="trace" || this.step.id==="diagnose" || this.step.id==="idea") return;
    const confirmed=await this.confirmation.ask(
      this.a.text("إعادة الكود الأصلي؟","Reset to original code?"),
      this.a.text("سيتم استبدال تعديلاتك في هذه الخطوة بالكود الأصلي للخطوة.","Your edits in this step will be replaced with the step's original starter code."),
      this.a.text("إعادة الكود الأصلي","Reset code")
    );
    if(!confirmed || this.busy()) return;
    delete this.r.drafts[this.step.id];
    delete this.r.stdinDrafts[this.step.id];
    this.r.verified[this.step.id]=false;
    this.load();
    this.save();
    this.message.set(this.a.text("تمت استعادة الكود الأصلي للخطوة","Original step code restored"));
  }
  ngOnDestroy(){this.host.nativeElement.removeEventListener("keydown",this.onCaptureKeydown,true);this.generation++;this.runner?.dispose();}
}
