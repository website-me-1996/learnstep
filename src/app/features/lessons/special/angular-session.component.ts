import {RunBenefitComponent,RunBenefitContext} from "../run-benefit.component";
import {LessonAgentGuideComponent} from "../lesson-agent-guide.component";
import { NgTemplateOutlet } from "@angular/common";
import { SourceEditorComponent } from "./source-editor.component";
import { answerIssue } from "./angular-answer";
import { Attempt, AttemptCoachComponent } from "../attempt-coach.component";
import { GhostTypingPadComponent } from "../focus/ghost-typing-pad.component";
import { LocalTutorService } from "../../../core/services/local-tutor.service";
import { FocusAiService } from "../../../core/services/focus-ai.service";
import { playHarmonicRewardChime } from "../../../core/focus-ai";
import { Component, DestroyRef, OnInit, effect, inject, input, signal } from "@angular/core";
import { RouterLink } from "@angular/router";
import { AngularWorkspaceStorageService } from "../../../core/services/angular-workspace-storage.service";
import { AppearancePreferencesService } from "../../../core/services/appearance-preferences.service";
import { CurriculumLocaleService } from "../../../core/services/curriculum-locale.service";
import { LearningFeedbackService } from "../../../core/services/learning-feedback.service";
import { CourseDocument, CourseLesson } from "../../../shared/models/curriculum";
import { SpecialStorage } from "./special-storage";
import { workspace, Mode } from "./angular-session";
import { isAllowedProjectPath, matchesExpectedSnippet, normalizeWhitespace, stripAngularComments } from "./angular-snippets";

@Component({
  selector:"learnstep-angular", imports:[NgTemplateOutlet,SourceEditorComponent,AttemptCoachComponent,GhostTypingPadComponent,RouterLink,LessonAgentGuideComponent,RunBenefitComponent], providers:[SpecialStorage],
  templateUrl:"./angular-session.component.html",styleUrl:"./special.css"
})
export class AngularSessionComponent implements OnInit {
  readonly plain=signal(false);
  readonly runBenefit=signal<RunBenefitContext|null>(null);
  readonly failedAttempt=signal<Attempt|null>(null);
  readonly lesson=input.required<CourseLesson>();
  readonly course=input.required<CourseDocument>();
  readonly a=inject(AppearancePreferencesService);
  readonly focusAi=inject(FocusAiService);
  private readonly locale=inject(CurriculumLocaleService);
  private readonly store=inject(SpecialStorage);
  private readonly db=inject(AngularWorkspaceStorageService);
  private readonly rewards=inject(LearningFeedbackService);
  private readonly tutor=inject(LocalTutorService);
  private readonly ref=inject(DestroyRef);
  private previous="";
  private session!:ReturnType<typeof workspace>;
  readonly ready=signal(false);
  readonly busy=signal(false);
  readonly message=signal("");
  readonly warning=signal("");
  readonly done=signal(false);
  readonly hints=signal(0);
  readonly activeStep=signal(0);
  private exported="";
  readonly building=signal(false);
  readonly terminal=signal("");
  private buildController?:AbortController;
  private verifiedBuild="";
  private autoSaveTimer?:ReturnType<typeof setTimeout>;
  constructor(){
    this.ref.onDestroy(()=>{
      this.cancelBuild();
      clearTimeout(this.autoSaveTimer);
    });
    effect(() => {
      if (this.focusAi.ghostEnabled() && this.ready()) {
        this.focusAi.updateGhostMatch(this.files[this.path] ?? "", this.ghostTarget);
      }
    });
  }
  get ghostTarget(): string {
    return (this.lesson().expected || this.lesson().code || "").trim();
  }
  cancelBuild(){this.buildController?.abort();}

  async runBuild(){
    if(this.busy() || this.building() || this.lesson().command!=="npm run build") return;
    this.runBenefit.set(null);
    this.warning.set(""); this.terminal.set(""); this.verifiedBuild="";
    if(!window.crossOriginIsolated || !window.isSecureContext){
      this.warning.set(this.a.text("التشغيل يحتاج متصفحًا يدعم العزل. نزّل ZIP وشغّل البناء محليًا.","Browser isolation required. Export ZIP and build locally."));
      return;
    }
    const controller=this.buildController=new AbortController();
    const snapshot=JSON.stringify(this.files);
    this.building.set(true);
    this.message.set(this.a.text("جارٍ تثبيت الحزم وبناء المشروع…","Installing packages and building…"));
    try{
      const {buildCourse}=await import("./course-build");
      await buildCourse(this.files,this.course().starterFiles!,controller.signal,
        text=>this.terminal.update(old=>(old+text).slice(-12000)));
      if(this.ref.destroyed || controller.signal.aborted || snapshot!==JSON.stringify(this.files)) return;
      this.verifiedBuild=snapshot;
      this.explainStep(this.step.instruction,this.files[this.target]||"",["البناء نجح وملفات الخرج اتأكدت. ده مش اختبار كامل لسلوك الواجهة.","Build and required output verified. This is not a full interface behavior test."]);
      this.message.set(this.a.text("نجح البناء. تابع إلى الخطوة التالية.","Build succeeded. Continue to the next step."));
    }catch(error){
      this.message.set("");
      const reason=error instanceof Error?error.message:"";
      this.warning.set(controller.signal.aborted ? this.a.text("توقف البناء.","Build cancelled.") :
        reason==="boot_timeout"?this.a.text("لم تبدأ بيئة البناء خلال 60 ثانية. أعد المحاولة أو نزّل ZIP.","Build environment did not start in 60 seconds. Retry or export ZIP.") :
        reason==="boot_failed"?this.a.text("تعذر تشغيل WebContainer. تحقق من دعم المتصفح واتصالك.","WebContainer could not start. Check browser support and connection.") :
        reason==="install_failed"?this.a.text("فشل تثبيت الحزم قبل بناء الكود. راجع سجل npm؛ لم تُحتسب الخطوة.","Package installation failed before compilation. Check npm output; no progress awarded.") :
        reason==="compile_failed"?this.a.text("رفض مترجم Angular البناء. راجع رسالة الخطأ في السجل.","Angular compilation failed. Review the error in the log.") :
        reason==="output"?this.a.text("لم نجد ملفات البناء المطلوبة. لم تُحتسب الخطوة.","Required build output is missing. No progress awarded.") :
        reason==="timeout"?this.a.text("انتهت مهلة التثبيت والبناء. أعد المحاولة أو نزّل ZIP.","Install/build timed out. Retry or export ZIP.") :
        reason==="config"?this.a.text("تغيّرت ملفات إعداد المشروع. راجعها وشغّل البناء محليًا.","Modified configuration. Review it and build locally.") :
        this.a.text("تعذر تأكيد البناء. راجع السجل أو نزّل ZIP للتجربة محليًا.","Build unverified. Check the log or export ZIP to build locally."));
    }finally{this.building.set(false);}
  }
  readonly dirty=signal(false);
  mode:Mode="playground";
  index=0;
  path="";
  get step(){return this.lesson().steps[this.index];}
  get files(){return this.session[this.mode];}
  get paths(){return Object.keys(this.files).sort();}
  get target(){return this.lesson().file??"package.json";}
  get order(){return this.course().lessons.indexOf(this.lesson());}
  get next(){return this.course().lessons[this.order+1];}
  get key(){return this.mode+"/"+this.lesson().id;}
  tr(text:string){return this.locale.translate("angular",text);}

  private autoDraftKey(stepId=this.step?.id??"0",mode=this.mode):string {
    return `ls-autosave-draft:angular:${this.store.profile||"default"}:${this.lesson().id}:${mode}:${stepId}`;
  }
  private readAutoDraft(key=this.autoDraftKey()):{path?:string;files?:Record<string,string>}|null {
    try {
      const raw=this.store.storage?.getItem(key);
      if(!raw) return null;
      const parsed=JSON.parse(raw) as unknown;
      if(!parsed || typeof parsed!=="object" || Array.isArray(parsed)) return null;
      const obj=parsed as Record<string,unknown>;
      if(!obj["files"] || typeof obj["files"]!=="object" || Array.isArray(obj["files"])) return null;
      const files:Record<string,string>={};
      for(const [k,v] of Object.entries(obj["files"] as Record<string,unknown>)){
        if(isAllowedProjectPath(k) && typeof v==="string" && v.length<=500000) files[k]=v;
      }
      if(!Object.keys(files).length) return null;
      const path=typeof obj["path"]==="string" && isAllowedProjectPath(obj["path"]) && obj["path"] in files ? obj["path"] : undefined;
      return {path,files};
    } catch { return null; }
  }
  private clearAutoDraft(key=this.autoDraftKey()):void {
    try { this.store.storage?.removeItem(key); } catch { /* ignore */ }
  }
  private restoreAutoDraft():void {
    const draft=this.readAutoDraft();
    if(!draft?.files) return;
    let changed=false;
    for(const [filePath,content] of Object.entries(draft.files)){
      if(this.files[filePath]!==content){
        this.files[filePath]=content;
        changed=true;
      }
    }
    if(draft.path) this.path=draft.path;
    if(changed){
      this.dirty.set(true);
      this.message.set(this.a.text("تمت استعادة مسودتك تلقائيًا","Draft restored automatically"));
    }
  }
  private scheduleAutoSave():void {
    clearTimeout(this.autoSaveTimer);
    const key=this.autoDraftKey();
    this.autoSaveTimer=setTimeout(()=>{
      if(this.ref.destroyed || this.busy() || this.building()) return;
      try {
        this.store.storage?.setItem(key,JSON.stringify({path:this.path,files:this.files}));
        if(!this.message()) this.message.set(this.a.text("تم حفظ المسودة تلقائيًا","Draft auto-saved"));
      } catch { /* ignore storage quota errors */ }
    },2000);
  }

  async ngOnInit(){
    try{
      const profile=this.store.profile;
      const saved=await this.db.read(profile);
      if(!saved.ok || !this.store.current() || !isAllowedProjectPath(this.target)) throw new Error();
      this.previous=JSON.stringify(saved.value);
      const lesson=this.lesson();
      this.session=workspace(saved.value,profile,this.course().starterFiles,lesson.id);
      const p=this.session.progress;
      this.mode=p.mode==="project"?"project":"playground";
      this.path=this.target;
      this.files[this.target]??="";
      const id=p.stepByLesson?.[lesson.id];
      this.index=Math.max(0,lesson.steps.findIndex(s=>s.id===id));
      if(this.index>2 && (lesson.command || typeof this.session.snapshots[this.key]!=="string")) this.index=2;
      this.activeStep.set(this.index);
      this.done.set(p.completed?.includes(lesson.id)??false);
      this.restoreAutoDraft();
      this.ready.set(true);
    } catch {
      this.warning.set(this.a.text("تعذر فتح مساحة العمل. لم نغيّر ملفاتك.","Cannot open workspace. Files unchanged."));
    }
  }

  private explainStep(task:string,code:string,evidence:readonly [string,string]){
    const lesson=this.lesson();
    this.runBenefit.set({track:"angular",concept:lesson.title,conceptEn:this.tr(lesson.title),task,
      lessonFact:lesson.whyUse||lesson.summary||lesson.concept||"",submission:code.slice(0,4000),evidence});
  }
  edit(code:string){
    this.runBenefit.set(null);
    this.verifiedBuild="";
    this.files[this.path]=code;
    this.message.set(""); this.failedAttempt.set(null); this.hints.set(0);
    this.dirty.set(true);
    if (this.focusAi.ghostEnabled()) {
      this.focusAi.updateGhostMatch(code, this.ghostTarget);
    }
    this.scheduleAutoSave();
  }
  applyGhostCode(snippet:string){
    this.path = this.target;
    const current = this.files[this.path] ?? "";
    const trimmed = snippet.trim();
    if (!trimmed || current.includes(trimmed)) return;
    const next = current.trim() ? `${current.trimEnd()}\n\n${trimmed}\n` : `${trimmed}\n`;
    this.edit(next);
  }

  async save(index=this.index,mode=this.mode,finish=false,practice=false){
    if(this.busy() || this.building()) return false;
    this.busy.set(true);
    this.runBenefit.set(null);
    this.warning.set("");
    this.message.set(""); this.failedAttempt.set(null);
    const priorDraftKey=this.autoDraftKey();
    clearTimeout(this.autoSaveTimer);
    try{
      const id=this.lesson().id;
      const profile=this.store.profile;
      const current=await this.db.read(profile);
      if(!current.ok || JSON.stringify(current.value)!==this.previous ||
          !this.store.current() || this.ref.destroyed) throw new Error();
      const s=this.session;
      const completed=new Set(s.progress.completed);
      if(finish) completed.add(id);
      const snapshots={...s.snapshots};
      if(practice) snapshots[this.key]=this.files[this.target];
      const data={...s.data, progress:{...s.progress,lessonIndex:this.order,mode,completed:[...completed],
        stepByLesson:{...s.progress.stepByLesson,[id]:this.lesson().steps[index].id},
        practiceSnapshots:snapshots},
        workspaces:{...s.spaces,project:s.project,playground:{...s.spaces.playground,[id]:s.playground},
          playgroundBaseline:{...s.spaces.playgroundBaseline,[id]:s.baseline}}};
      const write=await this.db.write(profile,data);
      if(!write.ok || !this.store.current() || this.ref.destroyed) throw new Error();
      const saved=await this.db.read(profile);
      if(!saved.ok || JSON.stringify(saved.value)!==JSON.stringify(data)) throw new Error();
      this.previous=JSON.stringify(data);
      this.session=workspace(data,profile,this.course().starterFiles,id);
      this.done.set(completed.has(id));
      if(index!==this.index || mode!==this.mode){
        this.hints.set(0);
        this.path=this.target;
      }
      this.mode=mode;
      this.files[this.target]??="";
      this.index=index;
      this.activeStep.set(index);
      this.dirty.set(false);
      this.clearAutoDraft(priorDraftKey);
      this.message.set(this.a.text("تم الحفظ","Saved"));
      if(priorDraftKey!==this.autoDraftKey()) this.restoreAutoDraft();
      if(!this.store.resume("angular",this.lesson(),index))
        this.warning.set(this.a.text("تعذّر تحديث رابط الاستئناف.","Resume link unavailable."));
      return true;
    } catch {
      this.warning.set(this.a.text("تعذّر تأكيد الحفظ. نزّل نسخة ZIP قبل إعادة فتح الدرس وتحقق من الملف النشط والمساحة المتاحة.",
        "Save unconfirmed. Download a ZIP before reopening. Check your profile and storage."));
      return false;
    } finally {this.busy.set(false);}
  }

  showHint(stage:number){
    if(this.busy()||this.building()||stage<=this.hints())return;
    this.hints.set(stage);
    const result=this.rewards.record(this.store.profile,"angular",{
      lessonId:this.lesson().id,lessonIndex:this.order,publicConcept:this.lesson().title,
      stepId:this.step.id,activity:this.step.type??this.step.id
    },false,undefined,stage,false);
    if(result==="failed")this.warning.set(this.a.text("تعذّر تسجيل التلميح","Could not record hint"));
  }

  async advance(answer?:number){
    if(this.busy() || this.building()) return;
    this.failedAttempt.set(null);
    this.runBenefit.set(null);
    const step=this.step;
    const quiz=step.id==="quiz";
    const practice=step.id==="practice";
    const lesson=this.lesson();
    const code=this.files[this.target];
    const clean=(v:string)=>normalizeWhitespace(stripAngularComments(v));
    if(!practice && !quiz && step.id!=="experiment"){
      await this.save(this.index+1);
      return;
    }
    const attemptKey = `${lesson.id}:${step.id}`;
    const log=(pass:boolean,line?:number,kind?:string,observed?:[string,string])=>{
      if(!pass) this.failedAttempt.set({
        profile:this.store.profile,track:"angular",line,kind:kind??(quiz?"concept":"snippet"),
        task:step.instruction,attemptKey,observed:observed??[this.message(),this.message()],excerpt:quiz?"":line?code.split("\n")[line-1]:code,
        userCode:quiz?"":code,targetCode:quiz?"":(lesson.expected??lesson.code??"")
      });
      if (!pass && !quiz) {
        this.focusAi.onFailedAttempt(code, {
          id: lesson.id,
          trackKey: "angular",
          title: lesson.title,
          task: step.instruction,
          syntaxBlueprint: lesson.expected ?? lesson.code ?? ""
        });
      } else if (pass) {
        playHarmonicRewardChime(quiz, this.focusAi.sensoryEnabled());
      }
      this.tutor.noteAttemptResult(this.store.profile,"angular",step.instruction,pass,attemptKey);
      const result=this.rewards.record(this.store.profile,"angular",{
        lessonId:lesson.id,lessonIndex:this.order,publicConcept:lesson.title,stepId:step.id,activity:step.type??step.id,line
      },pass,kind??(quiz?"concept":"output"));
      if(result==="failed") this.warning.set(this.a.text("تعذر حفظ التقييم","Feedback save failed"));
      if(result==="star") this.message.update(v=>v+this.a.text(" · نجمة جديدة"," · Star earned"));
    };
    if(lesson.command){
      if(this.verifiedBuild!==JSON.stringify(this.files)){
        this.message.set(this.a.text("شغّل البناء بنجاح بعد آخر تعديل أولًا.","Build successfully after your last edit first."));
        return;
      }
      if(quiz && answer!==step.correct){
        this.message.set(this.a.text("راجع نتيجة البناء وحاول مجددًا.","Review the build output and retry."));
        log(false); return;
      }
      if(await this.save(quiz?this.index:this.index+1,this.mode,quiz,practice) && (quiz || practice)) log(true);
      return;
    }
    if(!lesson.file || !lesson.expected) return;
    const issue=answerIssue(code,lesson);
    if(issue){
      const where=issue.line ? this.a.text(" · السطر "," · line ")+issue.line : "";
      const detail=issue.field ? " · "+issue.field : "";
      this.message.set(this.a.text("راجع الصياغة وأكمل الجزء المطلوب في ","Check syntax and complete the required part in ")+this.target+where+detail);
      log(false,issue.line,issue.kind,["راجع "+this.target+where+detail,"Check "+this.target+(issue.line?" · line "+issue.line:"")+detail]);
      return;
    }
    if(!matchesExpectedSnippet(code,lesson.expected)){
      this.message.set(this.a.text("راجع الصيغة المطلوبة في ","Check the required snippet in ")+this.target);
      log(false);
      return;
    }
    if(step.id==="experiment" && lesson.id==="final-review"){
      if(this.exported!==JSON.stringify(this.files)){
        this.message.set(this.a.text("نزّل نسخة ZIP من مشروعك أولًا.","Export your current ZIP first."));
        return;
      }
    } else if(!practice && lesson.id!=="final-review" && clean(code)===clean(this.session.snapshots[this.key]??code)){
      this.message.set(this.a.text("جرّب تعديل الكود نفسه في الملف المطلوب.","Change the actual code in the target file."));
      log(false,undefined,"unchanged",["لم يتغير الملف "+this.target,"No change in "+this.target]);
      return;
    }
    if(quiz && answer!==step.correct){
      this.message.set(this.a.text("راجع الفكرة وحاول تاني.","Review the concept and try again."));
      log(false);
      return;
    }
    if(await this.save(quiz?this.index:this.index+1,this.mode,quiz,practice)){
      if(quiz) this.message.set(this.tr(step.explanation||this.a.text("صحيح","Correct")));
      if(quiz || practice) log(true);
      if(!quiz)this.explainStep(step.instruction,code,["اتحقق المقطع المطلوب في الخطوة السابقة واتحفظت. تشغيل المشروع مطلوب للتأكد من سلوك الواجهة.","The previous step passed the snippet check and was saved. Run the project to confirm interface behavior."]);
    }
  }

  async download(){
    try{
      const snapshot=JSON.stringify(this.files);
      const zip=new (await import("jszip")).default();
      for(const [path,code] of Object.entries(JSON.parse(snapshot) as Record<string,string>)) zip.file(path,code);
      const url=URL.createObjectURL(await zip.generateAsync({type:"blob"}));
      const link=document.createElement("a");
      link.href=url;
      link.download="learnstep-"+this.mode+".zip";
      link.click();
      this.exported=snapshot;
      setTimeout(()=>URL.revokeObjectURL(url),30000);
    } catch {this.warning.set(this.a.text("تعذّر تنزيل الملفات","Download failed"));}
  }
}
