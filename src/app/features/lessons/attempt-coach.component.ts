import {AdaptiveComponent} from "../adaptive/adaptive.component";
import {identify} from "../adaptive/adaptive";
import { Component, DestroyRef, computed, inject, input, output, signal } from "@angular/core";
import { LocalTutorService } from "../../core/services/local-tutor.service";
import { LearnerStorageService } from "../../core/services/learner-storage.service";
import { AppearancePreferencesService } from "../../core/services/appearance-preferences.service";
import {retrievedHint} from "./hint-knowledge";

export interface Attempt {
  profile: string;
  track: string;
  kind: string;
  task: string;
  line?: number;
  excerpt?: string;
  observed?: readonly [string,string];
}

export function adviceFor(attempt:Attempt) {
  const {track,kind,line}=attempt;
  const focus = line ? ["راجع السطر "+line+" وحده.","Inspect line "+line+" alone."] :
    ["راجع آخر تعديل فقط.","Inspect your last change."];
  const trace = track==="database" ?
    ["اختار صف واحد وتتبّع القيم اللي فضلت بعد الخطوة الحالية.","Trace a single row through the current operation."] :
    track==="angular" ?
    ["راجع اسم الملف، ثم حدّد الجزء المسؤول عن التغيير المطلوب.","Check the file name, then locate the part responsible for the requested change."] :
    track==="csharp" || track==="js" ?
    ["تتبّع قيمة واحدة من أول تعريف لها لحد مكان استخدامها.","Trace one value from its declaration to its use."] :
    ["حدّد العنصر المطلوب وتوقّع تأثير آخر تعديل عليه.","Locate the target element and predict how your last change affects it."];
  const byError:Record<string,string[]>={
    syntax:["راجع علامات الفتح والإغلاق قبل موضع الخطأ مباشرة.","Check matching delimiters immediately before the error."],
    name:["طابق الاسم حرفًا حرفًا مع تعريفه في المثال.","Match the name to its declaration one character at a time."],
    unchanged:["غيّر القيمة المطلوبة نفسها واحتفظ بباقي المثال.","Change the requested value itself and preserve the rest of the example."],
    output:["قارن أول فرق بين النتيجة المطلوبة ومحاولتك. غيّر حاجة واحدة وجرب.","Compare the first difference with the target. Change one thing and retry."],
    concept:["استبعد اختيارًا واحدًا يتعارض مع المثال قبل ما تختار تاني.","Eliminate one choice that contradicts the example before retrying."],
    input:["راجع ترتيب قيم الإدخال. كل قراءة بتاخد القيمة التالية.","Check the input order. Each read consumes the next value."],
    order:["قارن ترتيب أول صفين بالترتيب المطلوب.","Compare the order of the first two rows to the target."],
    extra:["حدّد أول صف زائد وراجع شرط ظهوره.","Find the first extra row and review the condition that included it."],
    incomplete:["راجع اسم الحقل المطلوب ونوعه داخل التعريف وأكمل جسم الدالة قبل التحقق.","Check required field names and types in the declaration and finish the method body."],
    snippet:["قارن الجزء المطلوب بمحتوى الملف المحدد خارج التعليقات.","Compare the required snippet with active code in the target file."]
  };
  // A missing field is meaningful for Angular, but not a general SQL/HTML
  // diagnostic. Keep the action appropriate to the actual track.
  const incomplete:Record<string,string[]>={
    html:["حدّد الجزء المطلوب من العنصر وقارنه بالمثال، من غير إعادة كتابة الصفحة.","Locate the required part of the element and compare it with the example."],
    css:["راجع المحدد والخاصية المطلوبة؛ افحص تغييرًا واحدًا فقط.","Inspect the selector and required property, one change at a time."],
    js:["حدّد التعليمة المطلوبة التي لم تكتمل، ثم تتبّع أثرها على الناتج.","Locate the unfinished instruction and trace its effect on the output."],
    database:["حدّد خطوة الاستعلام الناقصة وقارن الأعمدة أو الصفوف المتوقعة.","Identify the missing query operation and compare the expected rows or columns."],
    csharp:["راجع التعريف أو التعليمة التي لم تكتمل في موضع الخطأ فقط.","Inspect the unfinished declaration or instruction at the error location."]
  };
  const specific=kind==="incomplete"&&Object.hasOwn(incomplete,track)?incomplete[track]:Object.hasOwn(byError,kind) ? byError[kind] : byError["output"];
  const grounded=[specific,trace,kind==="concept" ?
    ["توقّع أثر كل اختيار قبل ما تقرر.","Predict the effect of each choice before deciding."] : focus];
  // Every candidate stays anchored to checked evidence, even when AI selects a different option.
  const knowledge=retrievedHint(track,attempt.observed);
  if(knowledge)grounded[0]=[...knowledge.action];
  const observed=attempt.observed?.map(text=>text.trim().slice(0,400));
  return observed?.every(Boolean) ? [observed, ...grounded.slice(0,2).map(pair=>pair.map((text,i)=>observed[i]+" "+text))] : grounded;
}

export function attemptInput(attempt:Attempt,language:"ar"|"en"="en"){
  return {
    purpose:"error",track:attempt.track,diagnostic:attempt.kind,stage:1,language,
    concept:attempt.task.slice(0,180),excerpt:attempt.excerpt?.slice(0,300)??"",
    evidence:{line:attempt.line,diagnosis:attempt.observed?.[language==="ar"?0:1]?.slice(0,400)},
    verifiedDiagnostic:attempt.observed?.[language==="ar"?0:1]?.slice(0,400),
    options:adviceFor(attempt).map(pair=>pair[language==="ar"?0:1])
  };
}

@Component({
  selector:"learnstep-attempt-coach",
  imports:[AdaptiveComponent],
  template:`
    @if(builtIn()){
      @if(stage()>0){<p role="status" dir="auto" class="attempt-hint">{{a.text(...pairForStage())}}</p>
        @if(knowledge();as k){<p class="hint-visual" dir="auto">{{a.text(k.visual[0],k.visual[1])}}</p>}}
      @if(stage()<2){<button type="button" (click)="showHint()">{{stage() ? a.text("تلميح أوضح","More detail") : a.text("تلميح لمحاولتي","Hint for my attempt")}}</button>}
    }
    @if(a.locale()==="ar"){
      @if(skill();as key){<details class="adapt"><summary>تدريب قصير على نفس الفكرة</summary>@for(item of [attempt()];track item){<learnstep-adaptive [profile]="item.profile" [focus]="key" />}</details>}
      <details class="intelligence">
        <summary>اسأل عن محاولتك</summary>
        <input #question maxlength="180" placeholder="مثال: إيه الفرق بين WHERE و HAVING؟"
          aria-label="سؤال عن المحاولة" (input)="resetReply()" (keydown.enter)="$event.preventDefault();explain(question.value)" />
        <button type="button" (click)="explain(question.value)">اشرح لي</button>
        @if(localReply(); as reply){<p dir="auto" role="status">{{reply}}</p>}
      </details>
    }
    @if(tutor.status().enabled){
      <button type="button" [disabled]="busy()" (click)="ask()">
        {{a.text("تلميح محلي لمحاولتي","Local hint for this attempt")}}
      </button>
      <div role="status" class="model-hint-result" [attr.data-source]="answer() ? (fallback() ? 'rules' : generated() ? 'local-model-generated' : 'local-model') : null" [attr.aria-busy]="busy()">
        @if(busy()){ {{a.text("جارٍ تحليل محاولتك محليًا…","Analyzing your attempt locally…")}} }
        @if(answer(); as pair){
          @if(fallback()){ {{a.text("النموذج غير متاح. تلميح من قواعد الدرس","Model unavailable. Lesson hint")}} · }
          @else { <small>{{generated()?a.text("شرح مولّد من النموذج المحلي","Explanation generated by local model"):a.text("مختار بالنموذج المحلي","Selected by local model")}} · {{modelName()}}</small> }
          <p>{{a.text(pair[0],pair[1])}}</p>
          @if(generated();as text){<p dir="auto">{{text}}</p>}
        }
      </div>
    }
  `,
  styles:[`
    button { font:inherit; color:var(--app-accent); background:var(--app-surface);
      cursor:pointer; border:1px solid currentColor; border-radius:.7rem; min-height:44px; padding:.45rem .85rem }
    div { margin-block:.5rem; line-height:1.7; overflow-wrap:anywhere }
    .intelligence { margin-block:.8rem; padding:.75rem; border-radius:.8rem; background:var(--app-surface); overflow-wrap:anywhere }
    summary { cursor:pointer; color:var(--app-accent); font-weight:700 }
    input { display:block; box-sizing:border-box; margin-block:.6rem; width:100%; background:transparent;color:inherit; border:1px solid currentColor; border-radius:.6rem;padding:.7rem;font:inherit }
    .intelligence p { white-space:pre-wrap;line-height:1.8 }
    .hint-visual { border:1px solid var(--app-accent); padding:.65rem; border-radius:.7rem; line-height:1.7; }
  `]
})
export class AttemptCoachComponent {
  readonly attempt=input.required<Attempt>();
  readonly skill=computed(()=>identify(this.attempt().track,this.attempt().task));
  readonly builtIn=input(true);
  private requestId=0;
  private readonly response=signal<{attempt:Attempt;message:string}|null>(null);
  readonly localReply=computed(()=>{
    const result=this.response();
    return result?.attempt===this.attempt()?result.message:null;
  });
  resetReply(){this.requestId++;this.response.set(null);}
  async explain(question:string){
    const request=++this.requestId, attempt=this.attempt();
    const current=()=>!this.ref.destroyed && request===this.requestId && this.attempt()===attempt && this.a.locale()==="ar";
    const evidence=attempt.observed?.[0] || this.candidates()[0][0];
    this.response.set({attempt,message:"جارٍ فتح الشرح المحلي…"});
    try{
      const {teach}=await import("./intelligence");
      if(!current())return;
      const message=teach(question.slice(0,180),attempt.track,evidence);
      this.response.set({attempt,message});
      if(this.builtIn() && this.stage()===0)this.showHint();
    }catch{
      if(current())this.response.set({attempt,message:"تعذّر تحميل الشرح. "+evidence});
    }
  }
  readonly hintShown=output<number>();
  private readonly hintState=signal<{attempt:Attempt;stage:number}|null>(null);
  readonly stage=computed(()=>{const state=this.hintState();return state?.attempt===this.attempt()?state.stage:0;});
  readonly candidates=computed(()=>adviceFor(this.attempt()));
  readonly knowledge=computed(()=>retrievedHint(this.attempt().track,this.attempt().observed));
  readonly pairForStage=computed<[string,string]>(()=>{const pair=this.candidates()[Math.max(0,this.stage()-1)];return [pair[0],pair[1]];});
  showHint(){if(this.stage()>=2)return;const next=this.stage()+1;this.hintState.set({attempt:this.attempt(),stage:next});this.hintShown.emit(next);}
  readonly tutor=inject(LocalTutorService);
  readonly a=inject(AppearancePreferencesService);
  private readonly answerPair=signal<string[]|null>(null);
  readonly answer=computed(()=>this.resultAttempt()===this.attempt()&&this.resultLanguage()===this.a.locale()&&this.resultProfile()===this.tutor.status().profile?this.answerPair():null);
  readonly busy=signal(false);
  readonly fallback=signal(false);
  private readonly resultAttempt=signal<Attempt|null>(null);
  private readonly resultLanguage=signal<"ar"|"en">("en");
  private readonly resultProfile=signal<"light"|"balanced"|"advanced"|null>(null);
  private readonly generatedText=signal<string|null>(null);
  readonly generated=computed(()=>this.answer()?this.generatedText():null);
  readonly modelName=signal("");
  private readonly reader=inject(LearnerStorageService);
  private readonly ref=inject(DestroyRef);

  async ask(){
    const attempt=this.attempt(),language=this.a.locale(),profile=this.tutor.status().profile;
    const current=()=>{
      const active=this.reader.activeProfile();
      return !this.ref.destroyed && this.attempt()===attempt && this.a.locale()===language && this.tutor.status().profile===profile && active.ok && active.value.profile.id===attempt.profile;
    };
    if(this.busy() || !current()) return;
    this.resultAttempt.set(attempt);this.resultLanguage.set(language);this.resultProfile.set(profile);
    this.answerPair.set(null);this.generatedText.set(null);this.fallback.set(false);
    this.modelName.set(this.tutor.models[profile].name);
    this.busy.set(true);
    try {
      const choices=adviceFor(attempt);
      const result=await this.tutor.composeHint(attemptInput(attempt,language),current,index=>{
        if(current()&&this.tutor.status().enabled)this.answerPair.set(choices[index]);
      });
      if(current() && this.tutor.status().enabled){
        if(result){this.answerPair.set(choices[result.choice]);this.generatedText.set(result.text);}
        else if(!this.answerPair()){this.answerPair.set(choices[1]??choices[0]);this.fallback.set(true);}
      }
    } finally { if(!this.ref.destroyed)this.busy.set(false); }
  }
}
