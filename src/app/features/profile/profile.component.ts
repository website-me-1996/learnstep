import {Component,DestroyRef,HostListener,computed,inject,signal} from "@angular/core";
import {RouterLink} from "@angular/router";
import {AppearancePreferencesService} from "../../core/services/appearance-preferences.service";
import {AccountCloudService} from "../../core/services/account-cloud.service";
import {LearnerProgressService} from "../../core/services/learner-progress.service";
import {LEARNER_STORAGE,LearnerStorageService} from "../../core/services/learner-storage.service";
import {TrackCompletionService,type TrackCompletion} from "../../core/services/track-completion.service";
import {COURSE_TRACKS,type CourseTrack} from "../../shared/models/curriculum";
import {certificateKey,certificateName,eligible,parseCertificates,type CompletionCertificate} from "../../shared/models/certificates";
import type {LearnerProgressSnapshot} from "../../shared/models/learner-progress";
import {names} from "../progress/growth";

@Component({selector:"learnstep-profile",imports:[RouterLink],templateUrl:"./profile.component.html",styleUrl:"./profile.component.css"})
export class ProfileComponent{
 readonly a=inject(AppearancePreferencesService);
 readonly cloud=inject(AccountCloudService);
 private readonly storage=inject(LEARNER_STORAGE) as Storage|null;
 private readonly profiles=inject(LearnerStorageService);
 private readonly progress=inject(LearnerProgressService);
 private readonly completion=inject(TrackCompletionService);
 private readonly destroy=inject(DestroyRef);
 private generation=0;
 readonly data=signal<LearnerProgressSnapshot|null>(null);
 readonly rows=signal<TrackCompletion[]>([]);
 readonly records=signal<CompletionCertificate[]|null>(null);
 readonly loading=signal(true);
 readonly busy=signal(false);
 readonly notice=signal("");
 readonly displayName=signal("");
 readonly totalCompleted=computed(()=>{const rows=this.rows();return rows.length===COURSE_TRACKS.length&&rows.every(r=>r.completed!==null)?rows.reduce((sum,r)=>sum+r.completed!,0):null;});
 readonly names=names;
 readonly tracks=COURSE_TRACKS;
 readonly canView=computed(()=>!!this.cloud.account()&&["ready","syncing"].includes(this.cloud.phase()));
 readonly canIssue=computed(()=>this.canView()&&this.cloud.phase()==="ready"&&!this.busy()&&!this.loading()&&this.records()!==null&&!!certificateName(this.displayName()));
 constructor(){void this.refresh();}
 private read(profile:string):CompletionCertificate[]|null{
  try{if(!this.storage)return null;const raw=this.storage.getItem(certificateKey(profile));return parseCertificates(raw===null?null:JSON.parse(raw));}catch{return null;}
 }
 @HostListener("window:steplearn:progress-saved")
 @HostListener("window:steplearn:progress-imported")
 @HostListener("window:storage")
 async refresh(){
  const request=++this.generation;
  const result=this.progress.snapshot();
  const prior=this.data()?.profile.id;
  this.data.set(result.ok?result.value:null);this.rows.set([]);this.records.set(null);
  if(!result.ok){this.displayName.set("");this.loading.set(false);return;}
  const profile=result.value.profile;
  if(prior!==profile.id)this.displayName.set(profile.id==="default"?"":profile.name);
  this.records.set(this.read(profile.id));this.loading.set(true);
  let rows:TrackCompletion[]=[];
  try{rows=await this.completion.read(profile.id);}catch{}
  if(this.destroy.destroyed||request!==this.generation)return;
  const current=this.profiles.activeProfile();
  if(!current.ok||current.value.profile.id!==profile.id){this.data.set(null);this.records.set(null);this.loading.set(false);return;}
  this.rows.set(rows);this.loading.set(false);
 }
 row(track:CourseTrack){return this.rows().find(x=>x.track===track);}
 certificate(track:CourseTrack){return this.records()?.find(x=>x.track===track);}
 eligible=eligible;
 nameInput(event:Event){this.displayName.set((event.target as HTMLInputElement).value);}
 n(n:number|null|undefined){return n==null?this.a.text("غير متاح","Unavailable"):new Intl.NumberFormat(this.a.locale()==="en"?"en-US":"ar-EG").format(n);}
 date(at:number){return new Intl.DateTimeFormat(this.a.locale()==="en"?"en-US":"ar-EG",{dateStyle:"medium"}).format(at);}
 async issue(track:CourseTrack){
  const profile=this.data()?.profile.id,account=this.cloud.account(),name=certificateName(this.displayName());
  if(!profile||!account||!this.canIssue()||!this.storage)return;
  this.busy.set(true);this.notice.set("");
  try{
   const rows=await this.completion.read(profile);
   const current=this.profiles.activeProfile();
   if(this.destroy.destroyed||!current.ok||current.value.profile.id!==profile||this.cloud.account()!==account||this.cloud.phase()!=="ready")throw Error("state");
   const row=rows.find(x=>x.track===track);
   if(!eligible(row)||!row?.total)throw Error("incomplete");
   const key=certificateKey(profile),before=this.storage.getItem(key);
   const records=parseCertificates(before===null?null:JSON.parse(before));
   if(!records)throw Error("invalid");
   if(records.some(x=>x.track===track)){this.records.set(records);return;}
   const item:CompletionCertificate={id:"LS-"+crypto.randomUUID(),track,name,issuedAt:Date.now(),lessons:row.total};
   if(this.storage.getItem(key)!==before)throw Error("changed");
   const next=[...records,item];this.storage.setItem(key,JSON.stringify({version:1,items:next}));this.records.set(next);
   this.notice.set(this.a.text("تم حفظ شهادة الإكمال محليًا. تحقق من حالة المزامنة في الإعدادات.","Completion certificate saved locally. Check sync status in Settings."));
   window.dispatchEvent(new Event("steplearn:progress-saved"));
  }catch{this.notice.set(this.a.text("تعذر إصدار الشهادة. تحقق من اكتمال المسار والحساب ثم أعد المحاولة.","Certificate could not be issued. Check course completion and account, then retry."));}
  finally{this.busy.set(false);}
 }
 print(cert:CompletionCertificate){
  if(!this.canView()||!this.records()?.some(x=>x.id===cert.id))return;
  const popup=window.open("","_blank","width=900,height=650");
  if(!popup){this.notice.set(this.a.text("اسمح بالنوافذ المنبثقة للطباعة.","Allow pop-ups to print."));return;}
  popup.opener=null;
  const doc=popup.document;
  doc.documentElement.lang=this.a.locale()==="en"?"en":"ar";doc.documentElement.dir=this.a.locale()==="en"?"ltr":"rtl";
  doc.title="Learn Step · "+this.names[cert.track];
  const style=doc.createElement("style");style.textContent="@page{size:A4 landscape;margin:12mm}body{font:18px system-ui,sans-serif;color:#142537;margin:0;background:#fff}main{box-sizing:border-box;border:5px double #176c90;padding:35px;text-align:center;min-height:155mm;display:grid;align-content:center;gap:14px}h1,h2,p{margin:0}h1{color:#176c90;font-size:38px}h2{font-size:32px}small{color:#475569}button{margin:12px;padding:10px}@media print{button{display:none}}";doc.head.append(style);
  const main=doc.createElement("main");
  const line=(tag:string,value:string)=>{const el=doc.createElement(tag);el.textContent=value;main.append(el);};
  line("h1","Learn Step");line("p",this.a.text("شهادة إكمال مسار","Track completion certificate"));line("h2",cert.name);
  line("p",this.a.text("أكمل المسار التعليمي","Completed the learning track")+": "+this.names[cert.track]);
  line("p",this.n(cert.lessons)+" "+this.a.text("درسًا · تاريخ الإصدار: ","lessons · Issued: ")+this.date(cert.issuedAt));
  line("small",cert.id);line("small",this.a.text("سجل إكمال ذاتي من المنصة، غير معتمد أو قابل للتحقق العام.","Self-recorded platform completion; not accredited or publicly verifiable."));
  doc.body.replaceChildren(main);const button=doc.createElement("button");button.textContent=this.a.text("طباعة / حفظ PDF","Print / save PDF");button.onclick=()=>popup.print();doc.body.append(button);popup.focus();
 }
}
