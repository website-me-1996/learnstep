import { Component, DestroyRef, inject, input, signal } from "@angular/core";
import { LocalTutorService } from "../../core/services/local-tutor.service";
import { LearnerStorageService } from "../../core/services/learner-storage.service";
import { AppearancePreferencesService } from "../../core/services/appearance-preferences.service";

export interface Attempt {
  profile: string;
  track: string;
  kind: string;
  task: string;
  line?: number;
  excerpt?: string;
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
  const specific=Object.hasOwn(byError,kind) ? byError[kind] : byError["output"];
  return [specific,trace,kind==="concept" ?
    ["توقّع أثر كل اختيار قبل ما تقرر.","Predict the effect of each choice before deciding."] : focus];
}

export function attemptInput(attempt:Attempt){
  return {
    purpose:"error",track:attempt.track,diagnostic:attempt.kind,stage:1,
    concept:attempt.task.slice(0,180),excerpt:attempt.excerpt?.slice(0,300)??"",
    evidence:{line:attempt.line},options:adviceFor(attempt).map(pair=>pair[1])
  };
}

@Component({
  selector:"learnstep-attempt-coach",
  template:`
    @if(tutor.status().enabled){
      <button type="button" [disabled]="busy()" (click)="ask()">
        {{a.text("تلميح محلي لمحاولتي","Local hint for this attempt")}}
      </button>
      <div role="status">
        @if(busy()){ {{a.text("جارٍ اختيار التلميح على جهازك…","Choosing a hint locally…")}} }
        @if(answer(); as pair){
          @if(fallback()){ {{a.text("النموذج غير متاح. تلميح من قواعد الدرس","Model unavailable. Lesson hint")}} · }
          {{a.text(pair[0],pair[1])}}
        }
      </div>
    }
  `,
  styles:[`
    button { font:inherit; color:var(--app-accent); background:var(--app-surface);
      cursor:pointer; border:1px solid currentColor; border-radius:.7rem; min-height:44px; padding:.45rem .85rem }
    div { margin-block:.5rem; line-height:1.7; overflow-wrap:anywhere }
  `]
})
export class AttemptCoachComponent {
  readonly attempt=input.required<Attempt>();
  readonly tutor=inject(LocalTutorService);
  readonly a=inject(AppearancePreferencesService);
  readonly answer=signal<string[]|null>(null);
  readonly busy=signal(false);
  readonly fallback=signal(false);
  private readonly reader=inject(LearnerStorageService);
  private readonly ref=inject(DestroyRef);

  async ask(){
    const attempt=this.attempt();
    const current=()=>{
      const active=this.reader.activeProfile();
      return !this.ref.destroyed && this.attempt()===attempt && active.ok && active.value.profile.id===attempt.profile;
    };
    if(this.busy() || !current()) return;
    this.answer.set(null);
    this.busy.set(true);
    try {
      const index=await this.tutor.pick(attemptInput(attempt),current);
      if(current() && this.tutor.status().enabled){
        this.answer.set(adviceFor(attempt)[index??0]);
        this.fallback.set(index===null);
      }
    } finally { this.busy.set(false); }
  }
}
