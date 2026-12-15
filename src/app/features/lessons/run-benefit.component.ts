import {Component,computed,inject,input,signal,DestroyRef} from "@angular/core";
import {buildBenefitOptions} from "../../../../tutor-content.js";
import {AppearancePreferencesService} from "../../core/services/appearance-preferences.service";

import {LocalTutorService} from "../../core/services/local-tutor.service";
import {LearnerStorageService} from "../../core/services/learner-storage.service";

export interface RunBenefitContext {track:string;concept:string;conceptEn:string;task:string;lessonFact:string;submission:string;evidence?:readonly [string,string]}
const englishTrace:Record<string,string> = {
  html:"Find the element in the markup and identify the part of the preview it creates.",
  css:"Identify the selector, then the property and its value. Change one value in a separate experiment.",
  js:"Trace one value through an instruction. Predict an effect, then compare with the output.",
  database:"Follow one row through the current SQL operation and compare the resulting columns and rows.",
  csharp:"Trace one value from its declaration to its use, then compare it with the console output.",
  angular:"Locate the relevant file and instruction. Distinguish a successful build from actual interface behavior."
};
function benefitOptions(context:RunBenefitContext,more=false){
  return buildBenefitOptions({track:context.track,publicConcept:context.concept,task:context.task,lessonFact:context.lessonFact},context.submission,more,0);
}
export function runBenefit(context:RunBenefitContext,more=false,selected=0){
  const choice=Number.isInteger(selected)&&selected>=0&&selected<3?selected:0;
  const option=benefitOptions(context,more)[more?(choice===1?2:1):choice];
  const trace=englishTrace[context.track] || "Choose one instruction and trace its effect.";
  // Contextual fallback English is a model prompt, not learner-facing prose.
  const english=option.english.startsWith("Authored curriculum fact:") ?
    "Focus on one part of the example for "+context.conceptEn+". "+trace : option.english;
  return {arabic:option.summary,english:more?english+" "+trace:english,
    code:option.english.startsWith("Authored curriculum fact:")?"":option.code,result:option.result,next:option.next};
}
@Component({
 selector:"learnstep-run-benefit",
 template:`
 <section class="run-benefit" aria-label="Run explanation">
   <h3>{{a.text("فهم نتيجة التطبيق","Understand the run")}}</h3>
   <p>{{a.text("دي فكرة تعليمية عن المثال، مش حكم على صحة الكود. استخدم التحقق للتقييم.","This is a teaching explanation, not a verdict on your code. Use Check to grade it.")}}</p>
   @if(context().evidence;as evidence){<p data-run-evidence>{{a.text(evidence[0],evidence[1])}}</p>}
   <p dir="auto" data-run-benefit [attr.data-source]="modelSelected() && tutor.status().enabled ? 'local-model' : 'rules'">{{a.text(benefit().arabic,benefit().english)}}</p>
   @if(benefit().code){
     <h4>{{a.text("مثال توضيحي مستقل","Separate illustrative example")}}</h4>
     <pre dir="ltr">{{benefit().code}}</pre>
     @if(a.locale()!=="en"){<p dir="auto">{{benefit().result}}</p>}
     <small>{{a.text("المثال للتوضيح، وليس ناتج تشغيل محاولتك.","This example illustrates the concept; it is not your actual execution output.")}}</small>
   }
   @if(more() && a.locale()!=="en"){<p dir="auto">{{benefit().next}}</p>}
   @if(busy()){<small role="status">{{a.text("النموذج المحلي بيختار أسلوب الشرح…","Local model is choosing an explanation…")}}</small>}
   @if(tutor.status().enabled && tutor.status().profile !== "advanced" && !modelSelected()){
     <button type="button" [disabled]="busy()" (click)="choose()">{{a.text("راجع الشرح بالنموذج المحلي","Review explanation with local model")}}</button>
   }
   <button type="button" [attr.aria-pressed]="more()" (click)="more.set(!more())">{{more()?a.text("شرح مختصر","Short explanation"):a.text("توضيح أكثر","Explain more")}}</button>
 </section>`,
 styles:[`.run-benefit{margin-block:.75rem;padding:.75rem;border:1px solid var(--app-line);border-radius:.75rem;overflow-wrap:anywhere} pre{white-space:pre-wrap;overflow-wrap:anywhere}button{min-height:44px;font:inherit;color:var(--app-accent);background:var(--app-surface);border:1px solid currentColor;border-radius:.7rem;padding:.45rem .85rem;cursor:pointer}`]
})
export class RunBenefitComponent{
 readonly context=input.required<RunBenefitContext>();
 readonly a=inject(AppearancePreferencesService);
 readonly more=signal(false);
 readonly tutor=inject(LocalTutorService);
 private readonly reader=inject(LearnerStorageService);
 private readonly ref=inject(DestroyRef);
 readonly busy=signal(false);
 private readonly modelChoice=signal<{context:RunBenefitContext;profile:string;learner:string;index:number}|null>(null);
 readonly modelSelected=computed(()=>{
   const choice=this.modelChoice(),active=this.reader.activeProfile();
   return !!choice&&choice.context===this.context()&&choice.profile===this.tutor.status().profile&&active.ok&&choice.learner===active.value.profile.id&&this.tutor.status().enabled;
 });
 readonly selection=computed(()=>this.modelSelected()?this.modelChoice()!.index:0);
 readonly benefit=computed(()=>runBenefit(this.context(),this.more(),this.selection()));
  async choose(){
   const context=this.context(), active=this.reader.activeProfile(), model=this.tutor.status().profile;
   if(!active.ok || this.busy() || !this.tutor.status().enabled || model==="advanced" || this.modelSelected())return;
   const profile=active.value.profile.id;
   const current=()=>{const latest=this.reader.activeProfile();return !this.ref.destroyed && this.context()===context && latest.ok && latest.value.profile.id===profile && this.tutor.status().enabled && this.tutor.status().profile===model;};
   const assessment={purpose:"benefit",track:context.track,concept:context.concept.slice(0,180),stage:1,options:benefitOptions(context).map(o=>o.modelLabel)};
   this.busy.set(true);
   try{const selected=await this.tutor.pick(assessment,current);if(current()&&selected!==null){this.modelChoice.set({context,profile:model,learner:profile,index:selected});}}
   catch{/* Curated default stays available if local inference fails. */}
   finally{if(!this.ref.destroyed)this.busy.set(false);}
 }
}
