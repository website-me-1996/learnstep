import {Component,computed,inject,input} from "@angular/core";
import {LessonAgentsService,LessonAgentContext} from "../../core/services/lesson-agents.service";
import {AppearancePreferencesService} from "../../core/services/appearance-preferences.service";

const englishVisual:Record<string,string>={
 html:"Tag → visible element",css:"Selected element → rule → appearance",
 js:"Value before execution → instruction → effect",database:"Data → query → result rows",
 angular:"Component state → template → interface",csharp:"Value before execution → instruction → trace"
};

@Component({
 selector:"learnstep-lesson-agent-guide",
 template:`
 @if(plan();as guide){
 <details class="agent-guide">
   <summary>{{a.text("توجيه التطبيق","Practice guidance")}} · <span data-agent-level>{{levelLabel()}}</span></summary>
   <p data-agent-visual>{{visualText(guide.exercise.visual)}}</p>
   <p>{{a.text("خطوتك الحالية:","Current step:")}} <span dir="auto">{{task()}}</span></p>
   @if(failed() && guide.evaluation?.passed===false){
     <p data-agent-next="retry">{{a.text("أعد المحاولة في ضوء التلميح المرتبط بخطئك.","Retry using the hint for your actual error.")}}</p>
   }@else if(verified() && guide.next.action==="advance"){
     <p data-agent-next="advance">{{a.text("التحقق نجح. استخدم زر الخطوة التالية عند توفره.","Verified. Use the next-step control when available.")}}</p>
   }@else{
     <p data-agent-next="apply">{{approach()}}</p>
   }
   <small>{{a.text("توجيه محلي حسب محاولاتك. محرك الدرس وحده يقرر صحة الإجابة.","Local guidance from your attempts. Only the lesson checker decides correctness.")}}</small>
 </details>
 }
 `,
 styles:[`
 :host{display:block;min-width:0}
 .agent-guide{padding:.55rem .75rem;margin-block:.6rem;border:1px solid var(--app-line);border-radius:.7rem;overflow-wrap:anywhere}
 summary{cursor:pointer;min-height:44px;display:list-item;align-content:center;color:var(--app-accent)}
 p{margin:.45rem 0}small{color:var(--app-muted)}
 `]
})
export class LessonAgentGuideComponent{
 readonly track=input.required<string>();
 readonly lessonId=input.required<string>();
 readonly stepId=input.required<string>();
 readonly concept=input.required<string>();
 readonly task=input.required<string>();
 readonly activity=input("apply");
 readonly failed=input(false);
 readonly verified=input(false);
 readonly a=inject(AppearancePreferencesService);
 private readonly agents=inject(LessonAgentsService);
 readonly plan=computed(()=>{
   const context:LessonAgentContext={track:this.track(),lessonId:this.lessonId(),stepId:this.stepId(),
     concept:this.concept(),task:this.task(),activity:this.activity()};
   return this.agents.plan(context);
 });
 levelLabel(){
   const level=this.plan()?.level;
   return level==="confident"?this.a.text("تطبيق مستقل","Independent practice"):
     level==="practicing"?this.a.text("تطبيق مع مراجعة","Practice with review"):this.a.text("تطبيق موجّه","Guided practice");
 }
 visual(){return englishVisual[this.track()]||"One change → visible effect";}
 visualText(defaultAr:string){
   if(this.track()==="database" && this.activity()!=="sql"){
     return this.a.text("السيناريو ← القرار ← الأثر على البيانات","Scenario → decision → effect on data");
   }
   return this.a.text(defaultAr,this.visual());
 }
 approach(){
   // Never present stale historical failure guidance as current editor feedback.
   const level=this.plan()?.level;
   const quiz=["quiz","predict","prediction","choice","diagnose"].includes(this.activity());
   if(quiz)return this.a.text("اربط اختيارك بأثر واحد في المثال قبل التحقق.","Connect your choice to one observable effect before checking.");
   return level==="confident"?this.a.text("جرّب تعديلًا واحدًا وتحقق من أثره.","Make one change and verify its effect."):
     level==="practicing"?this.a.text("توقّع أثر التعديل ثم قارنه بالنتيجة.","Predict the effect, then compare it with the result."):
     this.a.text("حدّد موضع التغيير قبل أن تبدأ في الكتابة.","Locate the part to change before typing.");
 }
}
