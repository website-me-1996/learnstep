import {Component,inject,signal} from "@angular/core";
import {AccountCloudService} from "../../core/services/account-cloud.service";
import {AppearancePreferencesService} from "../../core/services/appearance-preferences.service";
@Component({
 selector:"learnstep-account-cloud",
 templateUrl:"./account-cloud-panel.component.html",
 styleUrl:"./account-cloud-panel.component.css"
})
export class AccountCloudPanelComponent{
 readonly cloud=inject(AccountCloudService);
 readonly staging=window.location.origin==="https://learnstep-staging.ahmed-esssam-ashour.workers.dev";
 readonly a=inject(AppearancePreferencesService);
 readonly loginFailed=signal(new URLSearchParams(window.location.search).get("cloud")==="error");
 readonly loginReason=signal(new URLSearchParams(window.location.search).get("reason")||"");
 readonly confirm=signal(false);readonly exported=signal(false);readonly notice=signal("");
 format(value:number){return new Intl.DateTimeFormat(this.a.locale()==="en"?"en":"ar",{dateStyle:"medium",timeStyle:"short"}).format(value);}
 async restore(){try{await this.cloud.sync(false,true);}finally{this.confirm.set(false);this.exported.set(false);}}
 reasonMessage(){
   const labels:Record<string,[string,string]>={
     token_invalid_client:["بيانات تطبيق Google على الخادم غير متطابقة. راجع Client ID وClient Secret في إعدادات الخادم.","Google application credentials do not match. Check server Client ID and Client Secret."],
     token_redirect_uri_mismatch:["عنوان الرجوع المسجل في Google لا يطابق عنوان الخادم.","Google redirect URI does not match this server."],
     token_invalid_grant:["انتهت محاولة الدخول أو استُخدمت من قبل. ابدأ تسجيل الدخول مرة أخرى.","The login attempt expired or was already used. Start sign-in again."],
     access_denied:["لم تكتمل الموافقة على الدخول.","Sign-in consent was not completed."]
   };
   const pair=labels[this.loginReason()];return pair?this.a.text(...pair):"";
 }
 async backup(){try{await this.cloud.exportLocal();this.exported.set(true);}catch{this.notice.set(this.a.text("تعذر تنزيل النسخة","Backup download failed"));}}
}
