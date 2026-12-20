import {missingColumn} from './missing-column';
import { Component, ElementRef, ViewChild, computed, inject, input, signal } from "@angular/core";
import { NgTemplateOutlet } from "@angular/common";
import { RouterLink } from "@angular/router";
import { Lab, practiceTracks } from "../../../../practice-catalog.js";
import { checkPracticeStep, practiceInputLimit, practiceStarter } from "./practice-check";
import { practiceFrameSource, practicePreviewMessage } from "../../../../practice-output.js";
import { practiceJournalContext, classifyPracticeError, practiceGuidance } from "./practice-feedback";
import { buildCsharpHintOptions, diagnoseCsharpAttempt } from "./csharp-hints";
import { createPracticeRunners } from "../../../../practice-runners.js";
import { AppearancePreferencesService } from "../../core/services/appearance-preferences.service";
import { LearnerStorageService, LEARNER_STORAGE } from "../../core/services/learner-storage.service";
import { LearningFeedbackService } from "../../core/services/learning-feedback.service";
import { AttemptCoachComponent, Attempt } from "../lessons/attempt-coach.component";
import { ReexplainPanelComponent, coachingStyleLabel, reexplainButtonText } from "../lessons/reexplain-panel.component";
import { LocalTutorService } from "../../core/services/local-tutor.service";
import type { CoachingStyle } from "../../core/services/native-code-diagnostics";
import { buildReexplanations } from "../../core/services/reexplain";
import { Checkpoint, Pair, Result, Step, checkPreview, contextCode, readLab, snippets } from "./lab-model";
import { BidiTextComponent } from "../../shared/components/bidi-text.component";

@Component({
  selector:"learnstep-lab",imports:[RouterLink,NgTemplateOutlet,AttemptCoachComponent,ReexplainPanelComponent,BidiTextComponent],
  templateUrl:"./lab.component.html",styleUrl:"./workspace.css",
  host:{"(window:message)":"receive($event)"}
})
export class LabComponent {
  readonly lab=input.required<Lab>();
  readonly next=input<Lab>();
  readonly a=inject(AppearancePreferencesService);
  private readonly feedback=inject(LearningFeedbackService);
  readonly tutor=inject(LocalTutorService);
  private readonly reader=inject(LearnerStorageService);
  private readonly storage=inject(LEARNER_STORAGE) as Storage|null;
  private readonly active=this.reader.activeProfile();
  private readonly profile=this.active.ok?this.active.value.profile.id:"";
  private readonly runners=createPracticeRunners(undefined,()=>
    new Worker(new URL("./practice-sqlite-worker.angular.js",import.meta.url),{type:"module"}));
  private prior:string|null=null;
  private job?:AbortController;
  private timer?:ReturnType<typeof setTimeout>;
  private candidate?:Result;
  private revision=0;
  @ViewChild("frame",{static:true}) frame!:ElementRef<HTMLIFrameElement>;
  readonly limit=practiceInputLimit;
  readonly state=signal<Checkpoint>({answers:[],cursor:0,draft:null});
  readonly busy=signal(false);
  readonly blocked=signal(false);
  readonly warning=signal("");
  readonly status=signal("");
  readonly attempt=signal<Result|null>(null);
  readonly coach=signal<Attempt|null>(null);
  readonly hints=signal(0);
  readonly reexplainIndex=signal(-1);
  readonly coachAnalysis=computed(()=>{
    const failed=this.coach();
    return failed && this.tutor.status().enabled ? this.tutor.diagnoseAttempt(failed) : null;
  });
  readonly practiceReexplanations=computed(()=>{
    const failed=this.coach();
    const analysis=this.coachAnalysis();
    return failed && analysis ? buildReexplanations(failed, analysis.diagnosis) : [];
  });
  readonly activeReexplanation=computed(()=>{
    const idx=this.reexplainIndex();
    return idx >= 0 ? this.practiceReexplanations()[idx] ?? null : null;
  });
  readonly solution=signal(false);
  readonly asideTab=signal<"output"|"data"|"expected">("output");
  readonly before=signal(false);
  readonly preview=signal(false);
  readonly measurement=signal("");
  code="";
  private get key(){return "learnstep-practice-v1:"+this.profile+":"+this.lab().id;}
  get step():Step|undefined{return this.lab().steps[this.state().cursor];}
  get accepted(){return this.state().answers[this.state().cursor];}
  get hasDataTab(){return !!this.lab().fixture?.tables?.length;}
  get hasExpectedTab(){return !this.before() && !!this.attempt()?.expected;}
  get showAsideTabs(){return this.hasDataTab || this.hasExpectedTab;}
  get activeAsideTab():"output"|"data"|"expected"{
    const tab=this.asideTab();
    if(tab==="data" && !this.hasDataTab) return "output";
    if(tab==="expected" && !this.hasExpectedTab) return "output";
    return tab;
  }
  get quickTokens():readonly string[]{
    const kind=this.step?.kind;
    const track=this.lab().track;
    if(kind==="sql" || (!kind && track==="sql")) return ["SELECT","WHERE","LIKE","'%'","=",";"];
    if(kind==="html") return ["<",">","/","=",'""'];
    if(kind==="css") return ["{","}",":",";"];
    return ["()", "=>", "{}", ";"];
  }
  get previous(){return [...this.state().answers.slice(0,this.state().cursor)].reverse().find(v=>v.result)?.result;}
  get latest(){return this.attempt()?.result??this.accepted?.result??(!this.step?this.previous:undefined);}
  get comparable(){return this.step?.kind==="css"?!!this.accepted:!!this.latest && ["sql","csharp"].includes(this.step?.kind??"");}
  get sample(){return this.attempt()?.evidence?.input??this.step?.cases?.[0]?.input;}
  get output(){
    if(!this.before() && this.latest) return this.latest;
    if(this.sample!==undefined) return {text:this.sample};
    if(this.step?.kind==="choice" || this.step?.bridge?.direction==="read") return this.previous;
    return this.lab().fixture?.tables.find(table=>table.name===this.step?.table);
  }
  get params(){
    const params=this.attempt()?.evidence?.params??this.latest?.params??this.step?.cases?.[0]?.params;
    return Object.entries(params??{}).map(([name,value])=>name+" = "+value).join(" · ");
  }
  get context(){return this.step?contextCode(this.lab(),this.step,snippets(this.state()),this.a.text("كودك هنا","Your code here")):"";}
  get example(){
    const step=this.step;
    const source=step?.options?.[step.correct??0]??step?.example??step?.canonical;
    return typeof source==="string"?source:this.label(source);
  }
  readonly guidance=computed(()=>{
    this.a.locale();
    const state=this.state();
    const step=this.lab().steps[state.cursor];
    const stage=this.hints();
    if(!step || stage<=0) return "";
    const pair=step.kind==="csharp" ? buildCsharpHintOptions({
      lab:this.lab(),step,userCode:this.code,snippets:snippets(state),attempt:this.attempt(),stage
    }).fallback : practiceGuidance(this.lab(),step,this.attempt())[stage-1];
    return this.label(pair);
  });
  readonly nativeDiagnosisText=computed(()=>{
    this.a.locale();
    const analysis=this.coachAnalysis();
    const stage=this.hints();
    if(!analysis || stage<=0) return "";
    const diag=analysis.diagnosis;
    const pair=stage>=2 ? diag.tier2 : diag.tier1;
    const text=this.a.text(pair[0], pair[1]).trim();
    const base=this.guidance().trim();
    if(!text || base===text || base.includes(text) || text.includes(base)) return "";
    return text;
  });
  readonly altBtnLabel=computed(()=>reexplainButtonText(this.reexplainIndex()>=0,this.a));
  styleLabel(style:CoachingStyle):string{
    return coachingStyleLabel(style,this.a);
  }
  reexplainPractice():void{
    const angles=this.practiceReexplanations();
    if(!angles.length) return;
    this.reexplainIndex.update(i=>(i+1)%angles.length);
  }
  label(value?:Pair){return value?this.a.text(...value):"";}

  ngOnInit(){
    try{
      if(!this.profile || !this.storage) throw new Error();
      this.prior=this.storage.getItem(this.key);
      this.state.set(readLab(this.lab(),this.prior));
      this.loadCode();
    } catch {this.fail();}
  }
  ngAfterViewInit(){this.renderPreview();}
  ngOnDestroy(){this.cancel();this.runners.stop();}
  private fail(){
    this.blocked.set(true);
    this.warning.set(this.a.text("تعذّر حفظ التدريب. انسخ محاولتك وراجع الملف النشط والتخزين قبل إعادة الفتح.",
      "Practice storage unavailable or changed. Copy your attempt and check your profile before reopening."));
  }
  private save(state:Checkpoint){
    if(this.blocked()) return false;
    try{
      const active=this.reader.activeProfile();
      if(!active.ok || active.value.profile.id!==this.profile || !this.storage ||
        this.storage.getItem(this.key)!==this.prior) throw new Error();
      const value=JSON.stringify(state);
      this.storage.setItem(this.key,value);
      this.prior=value;
      this.state.set(state);
      return true;
    } catch {this.fail();return false;}
  }
  private loadCode(){
    this.code=this.step && !this.accepted ?
      this.state().draft?.value??practiceStarter(this.step,snippets(this.state())):"";
  }
  private clear(){
    this.status.set("");this.attempt.set(null);this.coach.set(null);
    this.hints.set(0);this.reexplainIndex.set(-1);this.solution.set(false);this.before.set(false);
  }
  edit(value:string){
    if(this.busy() || !this.step || this.accepted) return;
    this.clear();
    this.code=value;
    this.save({...this.state(),draft:{id:this.step.id,value}});
  }
  insertToken(token:string,editor:HTMLTextAreaElement){
    if(this.busy() || !this.step || this.accepted) return;
    const value=editor.value;
    const start=editor.selectionStart??value.length;
    const end=editor.selectionEnd??start;
    editor.value=value.slice(0,start)+token+value.slice(end);
    this.edit(editor.value);
    const pos=token==='""'||token==="()"||token==="{}"?start+1:start+token.length;
    editor.focus();
    editor.setSelectionRange(pos,pos);
  }
  move(delta:number){
    const state=this.state(),cursor=state.cursor+delta;
    if(this.busy() || cursor<0 || cursor>state.answers.length || !this.save({...state,cursor})) return;
    this.asideTab.set("output");this.clear();this.loadCode();this.renderPreview();
  }
  private record(s:Step,passed:boolean,error?:string,stage?:number){
    const track=practiceTracks[this.lab().track].reward;
    const info=practiceJournalContext(this.lab(),s,this.a.locale(),track);
    const final=passed && this.state().answers.length===this.lab().steps.length;
    const outcome=this.feedback.record(this.profile,info.track,info,passed,error,stage,
      final?{track,stepId:"complete"}:false);
    if(outcome==="star") this.status.set(this.a.text("أكملت التمرين وحصلت على نجمة","Exercise complete · Star earned"));
    if(outcome==="failed") this.warning.set(this.a.text("تعذّر تسجيل التقييم.","Assessment could not be recorded."));
  }
  hint(){
    if(this.blocked() || !this.step || this.hints()>=2 || this.accepted) return;
    this.hints.update(n=>n+1);
    const failed=this.coach();
    const analysis=this.coachAnalysis();
    if(this.hints()===1 && failed && analysis){
      this.tutor.noteHintShown(this.profile,failed.track,failed.task,analysis.style,failed.attemptKey);
    }
    this.record(this.step,false,undefined,this.hints());
  }
  choose(index:number){
    if(this.step?.kind!=="choice" || this.accepted) return;
    this.asideTab.set("output");
    if(this.step.correct===index) this.approve({code:null});
    else {
      const choice=this.step.options?.[index];
      const hint=choice ? [
        "اختيارك «"+choice[0]+"» لا يحقق المطلوب. قارن أثره بالسؤال.",
        "Your choice “"+choice[1]+"” does not meet the task. Compare its effect with the question."
      ] as Pair : ["راجع السؤال واختار إجابة تانية.","Review the question and try another choice."] as Pair;
      this.reject({error:hint});
    }
  }
  private approve(result:Result){
    const s=this.step,state=this.state();
    if(!s || this.accepted || !this.save({...state,draft:null,answers:[...state.answers,
      {id:s.id,code:result.code??null,result:result.result}]})) return;
    this.clear();
    this.status.set(this.a.text("إجابة صحيحة","Correct"));
    this.record(s,true);
    this.tutor.noteAttemptResult(this.profile,practiceJournalContext(this.lab(),s,this.a.locale(),practiceTracks[this.lab().track].reward).track,this.label(s.task),true,`${this.lab().id}:${s.id}`);
    if(s.kind!=="interact") this.renderPreview();
  }
  private reject(result:Result){
    const s=this.step;
    if(!s || this.accepted) return;
    const kind=classifyPracticeError(s,result,this.code);
    const diag=s.kind==="csharp"?diagnoseCsharpAttempt({lab:this.lab(),step:s,userCode:this.code,
      snippets:snippets(this.state()),attempt:result,language:this.a.locale()}):null;
    this.hints.set(0);
    this.reexplainIndex.set(-1);
    const column=s.kind==="sql"&&result.error?missingColumn(this.example,result.result?.columns):undefined;
    this.attempt.set(diag?{...result,error:diag.summary}:column?{...result,error:column}:result);
    this.before.set(false);
    this.status.set([this.label(diag?.pinpointLabel),this.label(this.attempt()?.error)].filter(Boolean).join(" · "));
    const track=practiceJournalContext(this.lab(),s,this.a.locale(),practiceTracks[this.lab().track].reward).track;
    const attemptKey=`${this.lab().id}:${s.id}`;
    this.coach.set({profile:this.profile,track,task:this.label(s.task),attemptKey,kind,excerpt:this.code,userCode:this.code,targetCode:this.example,observed:this.attempt()?.error,...(diag?{line:diag.learnerLine}:{})});
    this.tutor.noteAttemptResult(this.profile,track,this.label(s.task),false,attemptKey);
    this.record(s,false,kind);
  }
  async check(){
    const step=this.step;
    if(!step || this.busy() || this.accepted || this.blocked() || ["choice","interact"].includes(step.kind)) return;
    if(!this.save({...this.state(),draft:{id:step.id,value:this.code}})) return;
    const run=this.job=new AbortController();
    this.asideTab.set("output");this.clear();this.busy.set(true);
    try {
      const result=await checkPracticeStep(this.lab(),step,this.code,snippets(this.state()),this.runners,run.signal);
      if(this.job!==run) return;
      if(result.code && step.kind==="js" && this.lab().web){
        this.candidate=result;
        this.timer=setTimeout(()=>this.finishPreview(undefined,this.a.text("انتهت مهلة المعاينة.","Preview timed out.")),5000);
        this.renderPreview();
        return;
      }
      this.cancel();
      if(result.code) this.approve(result);
      else this.reject(result);
    } catch {
      if(this.job!==run) return;
      this.cancel();
      this.status.set(this.a.text("تعذّر التحقق. أعد المحاولة.","Check unavailable. Retry."));
    }
  }
  private cancel(){
    clearTimeout(this.timer);
    this.job?.abort();this.job=undefined;this.candidate=undefined;this.busy.set(false);
  }
  stop(){
    this.cancel();this.runners.stop();this.renderPreview();
    this.status.set(this.a.text("تم إيقاف التشغيل.","Stopped."));
  }
  compare(before:boolean){this.asideTab.set("output");this.before.set(before);this.renderPreview();}
  private renderPreview(){
    const id=++this.revision;
    const code=snippets(this.state(),this.state().cursor+(this.before()?0:1));
    if(this.candidate?.code && this.step) code[this.step.id]=this.candidate.code;
    const web=this.lab().web;
    const show=!!web && (this.step?.kind!=="choice" || this.step.id==="review") &&
      (!!web.initialPreview || Object.keys(code).length>0);
    this.preview.set(show);this.measurement.set("");
    this.frame.nativeElement.srcdoc=show?practiceFrameSource(this.lab(),this.step,code,id):"";
  }
  private finishPreview(text:unknown,error?:string){
    if(!this.candidate) return;
    const result=checkPreview(this.candidate,this.step?.previewExpected,text,error);
    this.cancel();
    if(result.code) this.approve(result);
    else {this.renderPreview();this.reject(result);}
  }
  receive(event:MessageEvent){
    const data=event.data;
    if(!this.preview() || event.origin!=="null" || event.source!==this.frame.nativeElement.contentWindow ||
      data?.channel!==practicePreviewMessage || data.id!==this.revision) return;
    if(this.candidate && (data.ready===true || data.error)){
      this.finishPreview(data.text,data.error?String(data.error).slice(0,500):undefined);
      return;
    }
    if(typeof data.value==="string") this.measurement.set(data.value.slice(0,120));
    if(this.step?.kind==="interact" && !this.accepted){
      if(data.interacted===true) this.approve({code:null});
      else if(data.interactionFailed) this.reject({error:["الضغط لم ينتج التغيير المطلوب. "+this.step.task[0],"The click did not produce the required change. "+this.step.task[1]]});
    }
  }
}
