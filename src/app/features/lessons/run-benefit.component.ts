import {Component,computed,inject,input,signal} from "@angular/core";
import {buildBenefitOptions} from "../../../../tutor-content.js";
import {AppearancePreferencesService} from "../../core/services/appearance-preferences.service";

export interface RunBenefitContext {track:string;concept:string;conceptEn:string;task:string;lessonFact:string;submission:string}
const englishTrace:Record<string,string> = {
  html:"Find the element in the markup and identify the part of the preview it creates.",
  css:"Identify the selector, then the property and its value. Change one value in a separate experiment.",
  js:"Trace one value through an instruction. Predict an effect, then compare with the output."
};
export function runBenefit(context:RunBenefitContext,more=false){
  const options=buildBenefitOptions({track:context.track,publicConcept:context.concept,task:context.task,lessonFact:context.lessonFact},context.submission,more,0);
  const option=options[more?1:0];
  const trace=englishTrace[context.track] || "Choose one instruction and trace its effect.";
  // Contextual fallback English is a model prompt, not learner-facing prose.
  const english=option.english.startsWith("Authored curriculum fact:") ?
    "Focus on one part of the example for "+context.conceptEn+". "+trace : option.english;
  return {arabic:option.summary,english:more?english+" "+trace:english,
    code:option.code,result:option.result,next:option.next};
}
@Component({
 selector:"learnstep-run-benefit",
 template:`
 <section class="run-benefit" aria-label="Run explanation">
   <h3>{{a.text("فهم نتيجة التطبيق","Understand the run")}}</h3>
   <p>{{a.text("دي فكرة تعليمية عن المثال، مش حكم على صحة الكود. استخدم التحقق للتقييم.","This is a teaching explanation, not a verdict on your code. Use Check to grade it.")}}</p>
   <p dir="auto" data-run-benefit>{{a.text(benefit().arabic,benefit().english)}}</p>
   @if(benefit().code){
     <h4>{{a.text("مثال توضيحي مستقل","Separate illustrative example")}}</h4>
     <pre dir="ltr">{{benefit().code}}</pre>
     @if(a.locale()!=="en"){<p dir="auto">{{benefit().result}}</p>}
     <small>{{a.text("المثال للتوضيح، وليس ناتج تشغيل محاولتك.","This example illustrates the concept; it is not your actual execution output.")}}</small>
   }
   @if(more() && a.locale()!=="en"){<p dir="auto">{{benefit().next}}</p>}
   <button type="button" [attr.aria-pressed]="more()" (click)="more.set(!more())">{{more()?a.text("شرح مختصر","Short explanation"):a.text("توضيح أكثر","Explain more")}}</button>
 </section>`,
 styles:[`.run-benefit{margin-block:.75rem;padding:.75rem;border:1px solid var(--app-line);border-radius:.75rem;overflow-wrap:anywhere} pre{white-space:pre-wrap;overflow-wrap:anywhere}button{min-height:44px;font:inherit;color:var(--app-accent);background:var(--app-surface);border:1px solid currentColor;border-radius:.7rem;padding:.45rem .85rem;cursor:pointer}`]
})
export class RunBenefitComponent{
 readonly context=input.required<RunBenefitContext>();
 readonly a=inject(AppearancePreferencesService);
 readonly more=signal(false);
 readonly benefit=computed(()=>runBenefit(this.context(),this.more()));
}
