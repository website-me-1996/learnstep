import {Component,DestroyRef,inject,signal} from "@angular/core";
import {DEFAULT_MODEL,modelConfiguration,setModelConfiguration,createAgentRuntime,learningSiteActions,NetworkContact,NetworkTrace} from "../../../../public/oaw-runtime.js";
import {ConfirmationService} from "../../core/services/confirmation.service";
import {AppearancePreferencesService} from "../../core/services/appearance-preferences.service";

@Component({
  selector:"learnstep-model-panel",
  template:`
    <details>
      <summary>{{a.text("مزوّد الذكاء الاصطناعي وشبكة الوكلاء (AI Model & API key)","Optional AI Model & API key · Agent network")}}</summary>
      <p>{{a.text("إعدادات مؤقتة حتى إعادة تحميل الصفحة. لا يبدأ الاتصال إلا بطلب صريح لتلميح أو تشغيل شبكة.","In memory until reload. Contact starts only when you explicitly request a hint or run a network.")}}</p>
      <form (submit)="$event.preventDefault();apply(url.value,model.value,key,keyless.checked)">
        <label>{{a.text("عنوان المزوّد","Provider URL")}}<input #url type="url" dir="ltr" [value]="defaults.router"></label>
        <label>{{a.text("النموذج","Model")}}<input #model dir="ltr" [value]="defaults.model"></label>
        <label>{{a.text("المفتاح","API key")}}<input #key data-agent-check="key" type="password" dir="ltr" maxlength="2048" autocomplete="off" [disabled]="keyless.checked"></label>
        <label><input #keyless type="checkbox" (change)="key.value=''">{{a.text("المزوّد لا يحتاج مفتاحًا","Provider needs no key")}}</label>
        <div class="panel-actions">
          <button type="submit" data-agent-check="key-save">{{a.text("تفعيل لهذه الجلسة","Enable for this session")}}</button>
          <button type="button" (click)="clear();key.value='';keyless.checked=false">{{a.text("مسح الإعدادات","Clear settings")}}</button>
        </div>
      </form>
      <p role="status">{{notice()}}</p>
      @if(configuration();as config){<p dir="ltr">{{config.model}} · {{config.endpoint}}</p>}
      <section class="network" aria-labelledby="network-title">
        <h3 id="network-title">{{a.text("شبكة الوكلاء الأربعة","Four-agent network")}}</h3>
        <p>{{a.text("تحديد المستوى، تصميم التمرين، التقييم، والخطوة التالية. تجربة عامة لا تستخدم بيانات تعلمك.","Placement, exercise, evaluation and next step. The public demo does not use your learning records.")}}</p>
        <form class="chat-form" (submit)="submitLocal($event,localPrompt,url,model,key,keyless)">
          <label>{{a.text("اسأل شبكة Learn Step عن مفهوم برمجي عام","Ask the Learn Step agent network about a public coding concept")}}
            <textarea #localPrompt data-agent-check="input" dir="auto" rows="2" maxlength="1600"
              [placeholder]="a.text('مثال: اقترح تمرين HTML قصيرًا للمبتدئ','Example: Suggest a short HTML exercise for a beginner')"
              (keydown.enter)="onLocalEnter($event,localPrompt,url,model,key,keyless)"></textarea>
          </label>
          <div class="panel-actions">
            <button type="submit" data-agent-check="send" [disabled]="(!configuration()&&!key.value.trim()&&!keyless.checked)||!!running()">{{a.text("إرسال للشبكة","Send message")}}</button>
            <button type="button" data-network="local" [disabled]="!configuration()||!!running()" (click)="run('local')">{{a.text("جرّب شبكة Learn Step","Try Learn Step network")}}</button>
          </div>
        </form>
        <details class="peer">
          <summary>{{a.text("استخدام شبكة متوافقة","Use a compatible network")}}</summary>
          <p>{{a.text("اكتب طلبًا عامًا فقط. سيُرسل إلى المزوّد المحدد، وتحتاج كل جهة خارجية إلى موافقتك قبل الاتصال بها. لا تكتب مفاتيح أو بيانات شخصية.","Enter a public request only. It is sent to your configured provider; every external contact needs your approval. Do not enter secrets or personal data.")}}</p>
          <form (submit)="$event.preventDefault();run('peer',peerUrl.value,request.value)">
            <label>{{a.text("عنوان الشبكة المنتهي باسمها","Network URL ending with its name")}}<input #peerUrl type="url" dir="ltr" required maxlength="2048" autocomplete="off"></label>
            <label>{{a.text("الطلب العام","Public request")}}<textarea #request dir="auto" rows="3" maxlength="1600" required></textarea></label>
            <button data-network="peer" type="submit" [disabled]="!configuration()||!!running()">{{a.text("تشغيل الشبكة","Run network")}}</button>
          </form>
        </details>
        @if(running()){<button type="button" data-network="cancel" (click)="cancel()">{{a.text("إيقاف الطلب","Cancel request")}}</button>}
        <p role="status" data-network-status>{{networkStatus()}}</p>
        @if(history().length){
          <ol class="chat-history">@for(turn of history();track $index){<li dir="auto"><strong class="chat-prompt">{{turn.prompt}}</strong><p class="chat-reply">{{turn.reply}}</p></li>}</ol>
        }
        @if(result()){<output data-network-result dir="auto">{{result()}}</output>}
        @if(events().length){
          <details class="trace" open>
            <summary>{{a.text("سجل التنفيذ","Execution log")}}</summary>
            <ol>@for(event of events();track $index){<li dir="auto" [attr.data-kind]="event.kind" [attr.data-agent]="event.kind==='agent'?event.name:null">{{event.name||event.purpose||event.kind}} @if(event.origin){<bdi> · {{event.origin}}</bdi>} @if(event.message){ · {{event.message}}}</li>}</ol>
          </details>
        }
        <a href="/agent-manifest.json" target="_blank" rel="noopener noreferrer">{{a.text("ملف اكتشاف شبكة Learn Step","Learn Step discovery manifest")}}</a>
      </section>
    </details>`,
  styles:[`
    :host{display:block;min-width:0;overflow-wrap:anywhere}
    label,textarea,input:not([type=checkbox]){display:block;margin-block:.6rem}
    input,textarea,button{padding:.6rem;max-width:100%;box-sizing:border-box;background:var(--app-raised);color:inherit;border:1px solid var(--app-line);border-radius:.6rem;font:inherit}
    summary,button{cursor:pointer;color:var(--app-accent);min-height:44px}
    button:disabled{opacity:.55;cursor:default}
    .panel-actions{display:flex;flex-wrap:wrap;gap:.5rem;margin-block:.4rem}
    .network{border-top:1px solid var(--app-line);margin-top:1rem;padding-top:.75rem}
    .network output,.chat-history li{display:block;white-space:pre-wrap;overflow-wrap:anywhere;padding:.65rem;background:var(--app-raised);border-radius:.6rem}
    .chat-history{list-style:none;padding:0;margin:0 0 .5rem;display:grid;gap:.5rem}
    .chat-prompt{display:block;font-size:.92rem;color:var(--app-accent);margin-bottom:.25rem}
    .chat-reply{margin:0}
    .network textarea{width:100%;resize:vertical}
    .trace ol{padding-inline-start:1.4rem;max-height:16rem;overflow:auto}
    .network a{color:var(--app-accent)}
  `]
})
export class ModelPanelComponent {
  readonly a=inject(AppearancePreferencesService);
  readonly defaults=DEFAULT_MODEL;
  readonly configuration=signal(modelConfiguration());
  readonly notice=signal("");
  readonly running=signal<"local"|"peer"|null>(null);
  readonly networkStatus=signal("");
  readonly history=signal<readonly {prompt:string;reply:string}[]>([]);
  readonly result=signal("");
  readonly events=signal<NetworkTrace[]>([]);
  private lastPrompt="";
  private readonly confirmation=inject(ConfirmationService);
  private readonly ref=inject(DestroyRef);
  private controller?:AbortController;
  private readonly runtime=createAgentRuntime({
    actions:learningSiteActions,
    consent:details=>this.consent(details),
    trace:event=>{
      if(this.controller&&!this.controller.signal.aborted&&!this.ref.destroyed)
        this.events.update(items=>[...items,{kind:event.kind,name:event.name?.slice(0,140),
          origin:event.origin?.slice(0,250),purpose:event.purpose?.slice(0,300),message:event.message?.slice(0,300)}].slice(-100));
    }
  });
  constructor(){this.ref.onDestroy(()=>this.cancel());}

  private async consent(details:NetworkContact){
    if(this.ref.destroyed||details.signal.aborted||this.confirmation.pending())return false;
    const description=details.origin+"\n"+details.purpose+
      (details.arguments===undefined?"":"\n"+JSON.stringify(details.arguments));
    const answer=this.confirmation.ask(this.a.text("الموافقة على الاتصال","Approve external contact"),
      description,this.a.text("سماح لهذه المرة","Allow once"));
    const question=this.confirmation.pending();
    const abort=()=>{if(question&&this.confirmation.pending()===question)this.confirmation.answer(false);};
    details.signal.addEventListener("abort",abort,{once:true});
    if(details.signal.aborted)abort();
    try{return await answer&&!details.signal.aborted&&!this.ref.destroyed;}
    finally{details.signal.removeEventListener("abort",abort);}
  }
  cancel(){
    this.controller?.abort();
  }
  onLocalEnter(event:Event,field:HTMLTextAreaElement,url:HTMLInputElement,model:HTMLInputElement,key:HTMLInputElement,keyless:HTMLInputElement){
    const keyEvent=event as KeyboardEvent;
    if(keyEvent.shiftKey)return;
    keyEvent.preventDefault();
    this.submitLocal(event,field,url,model,key,keyless);
  }
  submitLocal(event:Event,field:HTMLTextAreaElement,url:HTMLInputElement,model:HTMLInputElement,key:HTMLInputElement,keyless:HTMLInputElement){
    event.preventDefault();
    if(!this.configuration()&&(key.value.trim()||keyless.checked)){
      this.apply(url.value,model.value,key,keyless.checked);
    }
    const message=field.value.trim();
    if(!message||!this.configuration()||this.running())return;
    field.value="";
    void this.run("local","",message);
  }
  async run(kind:"local"|"peer",url="",request=""){
    if(this.controller||!this.configuration()||this.ref.destroyed)return;
    if(kind==="peer"&&(!url.trim()||!request.trim()||request.length>1600)){
      this.networkStatus.set(this.a.text("أدخل عنوانًا وطلبًا عامًا صالحًا.","Enter a valid URL and public request."));
      return;
    }
    const prior=this.result().trim();
    if(prior&&this.lastPrompt){
      this.history.update(items=>[...items,{prompt:this.lastPrompt,reply:prior}].slice(-6));
    }
    const controller=new AbortController();
    this.controller=controller;this.running.set(kind);this.events.set([]);this.result.set("");
    this.networkStatus.set(this.a.text("يجري تشغيل الشبكة…","Running network…"));
    const current=()=>this.controller===controller&&!controller.signal.aborted&&!this.ref.destroyed;
    try{
      const options={signal:controller.signal,onText:(text:string)=>{
        if(current())this.result.update(previous=>(previous+text).slice(0,12000));
      }};
      const localPrompt=request.trim()||this.a.text("اقترح تمرين HTML عامًا قصيرًا للمبتدئ. راجع المسارات المتاحة.","Suggest one short public HTML exercise for a beginner. Review the available tracks.");
      this.lastPrompt=kind==="local"?localPrompt:request.trim();
      const response=kind==="local"?await this.runtime.runLocal(this.composeLocalMessage(localPrompt),options):
        await this.runtime.runPeer(url.trim(),request.trim(),options);
      if(current()){
        this.result.set(response.text.slice(0,12000));
        this.networkStatus.set(this.a.text("وصل رد الشبكة.","Network response received."));
      }
    }catch{
      if(current()){
        this.result.set("");
        this.networkStatus.set(this.a.text("تعذّر تشغيل الشبكة أو لم تتم الموافقة على الاتصال.","Network failed or contact was not approved."));
      }
    }finally{
      if(this.controller===controller){
        this.controller=undefined;
        if(!this.ref.destroyed){
          if(controller.signal.aborted){
            this.result.set("");
            this.networkStatus.set(this.a.text("تم إيقاف الطلب.","Request cancelled."));
          }
          this.running.set(null);
        }
      }
    }
  }
  apply(router:string,model:string,field:HTMLInputElement,keyless:boolean){
    this.cancel();
    try{
      setModelConfiguration({router,model,key:keyless?"":field.value,keyless});
      this.configuration.set(modelConfiguration());
      this.notice.set(this.a.text("تم التفعيل لهذه الجلسة.","Enabled for this session."));
    }catch{
      setModelConfiguration(null);
      this.configuration.set(null);
      this.notice.set(this.a.text("لم يتم التفعيل. تحقق من العنوان والنموذج والمفتاح.","Not enabled. Check URL, model and key."));
    }finally{field.value="";}
  }
  private composeLocalMessage(prompt:string){
    const current=prompt.slice(0,1600);
    const turns=this.history().slice(-3);
    if(!turns.length)return current;
    const suffix=`\nCurrent: ${current}`;
    const budget=1600-suffix.length;
    if(budget<=24)return current;
    const kept:string[]=[];
    let used=0;
    for(let i=turns.length-1;i>=0;i--){
      const entry=`Q: ${turns[i].prompt.slice(0,140)}\nA: ${turns[i].reply.slice(0,200)}`;
      const extra=entry.length+(kept.length?1:0);
      if(used+extra<=budget){kept.unshift(entry);used+=extra;}
      else break;
    }
    return kept.length?`${kept.join("\n")}${suffix}`:current;
  }
  clear(){
    this.cancel();
    setModelConfiguration(null);
    this.configuration.set(null);
    this.history.set([]);
    this.lastPrompt="";
    this.result.set("");
    this.notice.set(this.a.text("تم مسح الإعدادات.","Settings cleared."));
  }
}
