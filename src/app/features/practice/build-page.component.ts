import { Component, ElementRef, ViewChild, inject, signal } from "@angular/core";
import { RouterLink } from "@angular/router";
import { buildSteps, BuildStep } from "../lessons/web/engine/guided-web-steps";
import { buildFiles, checkBuildAnswer, classifyGuidedError, makeBuildPage, maxInputLength, restoreBuildAnswers } from "../lessons/web/engine/guided-web-engine";
import { AppearancePreferencesService } from "../../core/services/appearance-preferences.service";
import { LearnerStorageService, LEARNER_STORAGE } from "../../core/services/learner-storage.service";
import { LearningFeedbackService } from "../../core/services/learning-feedback.service";

// UI labels only; the authored step list remains the source of phase and completion state.
const buildPhases={plan:['خطّط','Plan'],html:['HTML','HTML'],css:['CSS','CSS'],js:['JavaScript','JavaScript']} as const;

export function restoreProject(raw:string|null){
  const saved=raw===null ? {answers:[]} : JSON.parse(raw);
  if(!Array.isArray(saved?.answers)) throw new Error("Invalid project");
  const answers=restoreBuildAnswers(saved.answers);
  const pending=buildSteps[answers.length];
  const cursor=Number.isInteger(saved.cursor)? Math.max(0,Math.min(saved.cursor,answers.length)):answers.length;
  const draft:string|null=pending && pending.id===saved.pending && typeof saved.draft==="string" ?
    saved.draft.slice(0,maxInputLength):null;
  const decision=pending?.decision && saved.decision===pending.id ? pending.id:null;
  return {answers,cursor,draft,decision};
}

@Component({
  imports:[RouterLink],templateUrl:"./build-page.component.html",styleUrl:"./workspace.css",
  host:{"(window:message)":"receive($event)"}
})
export class BuildPageComponent {
  readonly a=inject(AppearancePreferencesService);
  private readonly reader=inject(LearnerStorageService);
  private readonly storage=inject(LEARNER_STORAGE) as Storage|null;
  private readonly rewards=inject(LearningFeedbackService);
  private readonly active=this.reader.activeProfile();
  private readonly id=this.active.ok?this.active.value.profile.id:"";
  private readonly key="learnstep-guided-build-v1:"+this.id;
  private previous:string|null=null;
  readonly max=maxInputLength;
  readonly steps=buildSteps;
  readonly phases=Object.keys(buildPhases) as (keyof typeof buildPhases)[];
  phaseLabel(phase:keyof typeof buildPhases){const pair=buildPhases[phase];return this.a.text(pair[0],pair[1]);}
  phaseState(phase:keyof typeof buildPhases){
    const steps=buildSteps.map((step,index)=>({step,index})).filter(x=>x.step.phase===phase);
    if(this.step?.phase===phase)return "current";
    return steps.every(x=>x.index<this.state().answers.length)?"done":"pending";
  }
  readonly warning=signal("");
  readonly feedback=signal("");
  readonly state=signal(restoreProject(null));
  readonly before=signal(false);
  readonly hint=signal(false);
  readonly solution=signal(false);
  readonly measure=signal("");
  readonly blocked=signal(false);
  private revision=0;
  @ViewChild("frame",{static:true}) frame!:ElementRef<HTMLIFrameElement>;
  get step():BuildStep|undefined{return buildSteps[this.state().cursor];}
  get passed(){return this.state().cursor<this.state().answers.length;}
  get choices(){
    const s=this.step;
    return s?.choices??(s?.decision && this.state().decision!==s.id ? s.decision.options:undefined);
  }
  get files(){
    const {answers,cursor}=this.state();
    return buildFiles(answers.slice(0,cursor+(this.before()?0:1)));
  }
  get example(){
    const s=this.step;
    if(this.choices) return this.label(this.choices[s?.decision?.correct??0]);
    if(s?.id==="adjust"){
      const value=String(this.state().answers[buildSteps.findIndex(step=>step.id==="padding")]);
      return "padding: "+Math.max(8,parseFloat(value.split(":")[1])-2)+"px;";
    }
    return this.label(s?.example);
  }
  label(pair?:[string,string]){return pair?this.a.text(...pair):"";}

  ngOnInit(){
    try {
      if(!this.storage || !this.id) throw new Error();
      this.previous=this.storage.getItem(this.key);
      this.state.set(restoreProject(this.previous));
    } catch {this.fail();}
  }
  ngOnViewInit(){this.preview();}
  private fail(){
    this.blocked.set(true);
    this.warning.set(this.a.text("تعذّر الحفظ. انسخ تعديلك وراجع التخزين والملف النشط قبل إعادة الفتح.",
      "Cannot save. Copy your changes and check storage and the active profile before reopening."));
  }
  private save(next:ReturnType<typeof restoreProject>){
    if(this.blocked()) return false;
    try {
      const active=this.reader.activeProfile();
      if(!active.ok || active.value.profile.id!==this.id || !this.storage ||
          this.storage.getItem(this.key)!==this.previous) throw new Error();
      const data=JSON.stringify({...next,pending:buildSteps[next.answers.length]?.id});
      this.storage.setItem(this.key,data);
      this.previous=data;
      this.state.set(next);
      return true;
    } catch {this.fail();return false;}
  }
  edit(draft:string){
    this.feedback.set("");
    this.save({...this.state(),draft});
  }
  private record(s:BuildStep,pass:boolean,error?:string,decision=false,stage?:number){
    const track=s.phase==="plan"?"html":s.phase;
    const result=this.rewards.record(this.id,track,{
      lessonId:"guided-invitation",stepId:s.id+(decision?"-decision":""),
      publicConcept:this.label(s.title),activity:decision?"choice":s.kind
    },pass,error,stage,s.kind==="preview");
    if(result==="failed") this.warning.set(this.a.text("لم يُحفظ التقييم.","Assessment could not be saved."));
  }
  toggleHint(){
    this.hint.update(v=>!v);
    if(this.hint() && this.step) this.record(this.step,false,undefined,!!this.choices && !!this.step.decision,1);
  }
  choose(index:number){
    const s=this.step;
    if(!s || !this.choices || this.passed) return;
    if(index!==(s.decision?.correct??0)){
      this.feedback.set(this.label(s.decision?.retry??s.retry));
      this.record(s,false,"concept",!!s.decision);
    } else if(s.kind==="choice") this.accept(true);
    else if(this.save({...this.state(),decision:s.id})){
      this.record(s,true,undefined,true);
      this.reset();
    }
  }
  check(code:string){
    const s=this.step;
    if(!s || this.passed || this.choices || s.kind==="preview") return;
    const result=checkBuildAnswer(s,code,this.state().answers);
    if(result.code) this.accept(result.code);
    else {
      this.feedback.set(this.label(result.error));
      this.record(s,false,classifyGuidedError(s,result.error,code));
    }
  }
  private accept(answer:string|true){
    const s=this.step;
    if(!s || this.passed) return;
    if(this.save({...this.state(),answers:[...this.state().answers,answer],draft:null,decision:null})){
      this.record(s,true);
      this.reset();
    }
  }
  move(offset:number){
    const state=this.state();
    const cursor=state.cursor+offset;
    if(cursor>=0 && cursor<=state.answers.length && this.save({...state,cursor})) this.reset();
  }
  private reset(){
    this.feedback.set("");
    this.hint.set(false);
    this.solution.set(false);
    this.compare(false);
  }
  compare(before:boolean){
    this.before.set(before);
    this.measure.set("");
    this.preview();
  }
  private page(previewScript=""){
    return makeBuildPage(this.files,{lang:this.a.locale(),title:this.a.text("دعوة لورشة","Workshop invitation"),previewScript});
  }
  private preview(){
    const revision=++this.revision;
    this.frame.nativeElement.srcdoc=this.page(`
      const card=document.querySelector(".invite");
      function report(clicked){
        if(card) parent.postMessage({type:"guided-size",revision:${revision},clicked,
          width:Math.round(card.getBoundingClientRect().width),padding:parseFloat(getComputedStyle(card).paddingInlineStart)},"*");
      }
      document.querySelector("#details-button")?.addEventListener("click",e=>{
        if(e.isTrusted && document.querySelector("#details-message")?.textContent.trim()) report(true);
      });
      if(card) new ResizeObserver(()=>report(false)).observe(card);
    `);
  }
  receive(event:MessageEvent){
    const data=event.data;
    if(!this.frame || event.source!==this.frame.nativeElement.contentWindow || data?.type!=="guided-size" ||
      data.revision!==this.revision || event.origin!=="null") return;
    if(Number.isFinite(data.width) && Number.isFinite(data.padding)){
      this.measure.set(this.a.text("العرض ","Width ")+data.width+"px · padding "+data.padding+"px");
    }
    if(data.clicked===true && this.step?.kind==="preview" && !this.passed) this.accept(true);
  }
  download(){
    if(this.step || this.state().answers.length!==this.steps.length) return;
    const link=document.createElement("a");
    const url=URL.createObjectURL(new Blob([this.page()],{type:"text/html;charset=utf-8"}));
    link.href=url;
    link.download="invitation.html";
    link.click();
    setTimeout(()=>URL.revokeObjectURL(url),30000);
  }
}
