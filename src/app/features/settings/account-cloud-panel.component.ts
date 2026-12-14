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
 readonly a=inject(AppearancePreferencesService);
 readonly loginFailed=signal(new URLSearchParams(window.location.search).get("cloud")==="error");
 readonly loginReason=signal(new URLSearchParams(window.location.search).get("reason")||"");
 readonly confirm=signal(false);readonly exported=signal(false);readonly notice=signal("");
 format(value:number){return new Intl.DateTimeFormat(this.a.locale()==="en"?"en":"ar",{dateStyle:"medium",timeStyle:"short"}).format(value);}
 async backup(){try{await this.cloud.exportLocal();this.exported.set(true);}catch{this.notice.set(this.a.text("تعذر تنزيل النسخة","Backup download failed"));}}
}
