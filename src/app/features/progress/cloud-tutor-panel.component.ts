import {Component,DestroyRef,HostListener,computed,effect,inject,input,signal,untracked} from "@angular/core";
import {AccountCloudService} from "../../core/services/account-cloud.service";
import {AppearancePreferencesService} from "../../core/services/appearance-preferences.service";
import {WeeklyCoachingSummary} from "../../shared/models/learner-progress";
import {trustedWeeklyPlan} from "../../core/services/local-tutor.service";
import {CLOUD_TUTOR_ORIGIN,CLOUD_TUTOR_VERSION,CloudTutorError,CloudTutorStatus,CloudReview,buildCloudWeeklyRequest,cloudTutorRequest,parseCloudTutorStatus,parseCloudReview} from "../../core/services/cloud-tutor-client";

@Component({
 selector:"learnstep-cloud-tutor",
 templateUrl:"./cloud-tutor-panel.component.html",
 styleUrl:"./cloud-tutor-panel.component.css"
})
export class CloudTutorPanelComponent {
 readonly summary=input<WeeklyCoachingSummary|null>(null);
 readonly profileId=input<string|null>(null);
 readonly accountCloud=inject(AccountCloudService);
 readonly a=inject(AppearancePreferencesService);
 private readonly ref=inject(DestroyRef);
 readonly staging=globalThis.location?.origin===CLOUD_TUTOR_ORIGIN;
 readonly online=signal(navigator.onLine);
 private readonly checkedState=signal<{account:string;profile:string|null;status:CloudTutorStatus}|null>(null);
 readonly checked=computed(()=>{
   const state=this.checkedState();
   return state&&state.account===this.accountCloud.account()&&state.profile===this.profileId()?state.status:null;
 });
 readonly busy=signal(false);
 readonly notice=signal<"error"|"quota"|"session"|"disabled"|"consent"|"unknown"|"revoked"|null>(null);
 private readonly reviewed=signal<{account:string;profile:string|null;summary:WeeklyCoachingSummary;value:CloudReview}|null>(null);
 readonly review=computed(()=>{
   const r=this.reviewed();
   return r&&r.account===this.accountCloud.account()&&r.profile===this.profileId()&&r.summary===this.summary()?r.value:null;
 });
 readonly eligible=computed(()=>this.accountCloud.phase()==="ready"&&this.profileId()==="default"&&!!this.accountCloud.account()&&!!buildCloudWeeklyRequest(this.summary())&&!!this.summary()&&!!trustedWeeklyPlan(this.summary()!));
 private controller:AbortController|null=null;
 private revision=0;
 constructor(){
   effect(()=>{
     this.accountCloud.account();this.profileId();
     untracked(()=>{this.cancel();this.checkedState.set(null);this.notice.set(null);this.reviewed.set(null);});
   });
   this.ref.onDestroy(()=>this.cancel());
 }
 private cancel(){
   this.revision++;this.controller?.abort();this.controller=null;this.busy.set(false);
 }
 @HostListener("window:online") @HostListener("window:offline")
 connection(){this.online.set(navigator.onLine);}
 private async run(action:"status"|"accept"|"revoke"|"weekly"){
   const account=this.accountCloud.account(),summary=this.summary(),profile=this.profileId(),status=this.checked();
   if(!this.staging||!account||!this.online()||this.busy())return;
   if(action==="accept"&&(!status?.enabled||status.consent||!this.eligible()))return;
   if(action==="revoke"&&!status?.consent)return;
   if(action==="weekly"&&(!status?.enabled||!status.consent||!this.eligible()||!summary))return;
   const evidence=action==="weekly"?buildCloudWeeklyRequest(summary):null;
   const expected=action==="weekly"&&summary?trustedWeeklyPlan(summary)?.id:null;
   if(action==="weekly"&&(!evidence||!expected))return;
   const revision=++this.revision,controller=new AbortController();
   this.controller=controller;this.busy.set(true);this.notice.set(null);this.reviewed.set(null);
   const timer=setTimeout(()=>controller.abort(),action==="weekly"?90000:15000);
   const current=()=>!this.ref.destroyed&&revision===this.revision&&account===this.accountCloud.account()&&profile===this.profileId();
   try{
     const value=await cloudTutorRequest(account,action,controller.signal,evidence??undefined);
     if(!current())return;
     if(action==="status"){
       const parsed=parseCloudTutorStatus(value);
       if(!parsed)throw new CloudTutorError(0);
       this.checkedState.set({account,profile,status:parsed});
     }else if(action==="accept"||action==="revoke"){
       const v=value as {consent?:unknown;consentVersion?:unknown}|null;
       const consent=action==="accept";
       if(!v||v.consent!==consent||v.consentVersion!==CLOUD_TUTOR_VERSION||!status)throw new CloudTutorError(0);
       this.checkedState.set({account,profile,status:{...status,consent}});
       if(!consent)this.notice.set("revoked");
     }else if(summary===this.summary()&&this.eligible()&&summary&&expected){
       const parsed=parseCloudReview(value,expected);
       if(!parsed)throw new CloudTutorError(0);
       this.reviewed.set({account,profile,summary,value:parsed});
     }
   }catch(error){
     if(!current())return;
     const code=error instanceof CloudTutorError?error.status:0;
     if(code===401||code===409){this.checkedState.set(null);this.notice.set("session");}
     else if(code===429)this.notice.set("quota");
     else if(code===403){this.checkedState.set(null);this.notice.set("consent");}
     else if(code===503){this.checkedState.set(null);this.notice.set("disabled");}
     else {if(action!=="weekly")this.checkedState.set(null);this.notice.set(action==="accept"||action==="revoke"?"unknown":"error");}
   }finally{
     clearTimeout(timer);
     if(current()){this.controller=null;this.busy.set(false);}
   }
 }
 check(){return this.run("status");}
 accept(){return this.run("accept");}
 revoke(){return this.run("revoke");}
 ask(){return this.run("weekly");}
}
