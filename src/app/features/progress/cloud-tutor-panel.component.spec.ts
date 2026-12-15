import {signal} from "@angular/core";
import {TestBed} from "@angular/core/testing";
import {afterEach,expect,it,vi} from "vitest";
import {AccountCloudService} from "../../core/services/account-cloud.service";
import {AppearancePreferencesService} from "../../core/services/appearance-preferences.service";
import {WeeklyAnalyticsService} from "../../core/services/weekly-analytics.service";
import {CLOUD_TUTOR_ORIGIN} from "../../core/services/cloud-tutor-client";
import {CloudTutorPanelComponent} from "./cloud-tutor-panel.component";
const status={enabled:true,consent:false,consentVersion:"weekly-aggregates-v1",dailyAccountLimit:1,dailyPilotLimit:3,sharedRequestLimit:9};
const coach=()=>new WeeklyAnalyticsService().read([1,2,3,4].map(i=>({kind:"attempt",at:Date.now()-i*60000,track:"html",lessonId:"private-lesson",stepId:"private-step-"+i,passed:false,error:"syntax",concept:"private-concept"})))!.summary;
function setup(origin=CLOUD_TUTOR_ORIGIN){
 vi.stubGlobal("location",new URL(origin+"/progress"));
 vi.stubGlobal("navigator",{onLine:true});
 const account=signal<string|null>("A".repeat(43)),phase=signal("ready");
 const fetcher=vi.fn(async(_url:string,_init:RequestInit)=>Response.json(status));
 vi.stubGlobal("fetch",fetcher);
 TestBed.configureTestingModule({imports:[CloudTutorPanelComponent],providers:[
 {provide:AccountCloudService,useValue:{account,phase}},
 {provide:AppearancePreferencesService,useValue:{text:(_ar:string,en:string)=>en}}
 ]});
 const fixture=TestBed.createComponent(CloudTutorPanelComponent);
 fixture.componentRef.setInput("summary",coach());
 fixture.componentRef.setInput("profileId","default");
 fixture.detectChanges();
 return {fixture,panel:fixture.componentInstance,account,phase,fetcher};
}
afterEach(()=>{TestBed.resetTestingModule();vi.unstubAllGlobals();});
it("never fetches on render or sends evidence on consent; explicit review and revoke only",async()=>{
 const {fixture,panel,fetcher}=setup();
 expect(fetcher).not.toHaveBeenCalled();
 await panel.ask();await panel.accept();expect(fetcher).not.toHaveBeenCalled();
 await panel.check();expect(panel.checked()?.consent).toBe(false);
 fetcher.mockImplementation(async()=>Response.json({consent:true,consentVersion:status.consentVersion}));
 await panel.accept();expect(panel.checked()?.consent).toBe(true);
 expect(fetcher).toHaveBeenCalledTimes(2);
 fetcher.mockImplementation(async()=>Response.json({source:"trusted_evidence",workoutId:"syntax-compare",review:"agreed"}));
 await panel.ask();expect(panel.review()).toBe("agreed");
 fetcher.mockImplementation(async()=>Response.json({consent:false,consentVersion:status.consentVersion}));
 await panel.revoke();expect(panel.checked()?.consent).toBe(false);expect(panel.notice()).toBe("revoked");
 await panel.ask();expect(fetcher).toHaveBeenCalledTimes(4);
 fixture.detectChanges();expect(fixture.nativeElement.textContent).toContain("Consent revocation confirmed");
});
it("allows confirmed revocation even when pilot is disabled or profile cannot submit",async()=>{
 const {fixture,panel,fetcher}=setup();
 fixture.componentRef.setInput("profileId","learner-other");fixture.detectChanges();
 fetcher.mockImplementation(async()=>Response.json({...status,enabled:false,consent:true}));
 await panel.check();await panel.ask();await panel.accept();expect(fetcher).toHaveBeenCalledTimes(1);
 fetcher.mockImplementation(async()=>Response.json({consent:false,consentVersion:status.consentVersion}));
 await panel.revoke();expect(fetcher).toHaveBeenCalledTimes(2);expect(panel.checked()?.consent).toBe(false);
});
it("clears account-scoped consent and ignores delayed previous-account response",async()=>{
 const {fixture,panel,account,fetcher}=setup();
 let resolve!:(r:Response)=>void;
 fetcher.mockImplementation(()=>new Promise(r=>{resolve=r;}));
 const pending=panel.check();account.set("B".repeat(43));fixture.detectChanges();
 resolve(Response.json({...status,consent:true}));await pending;
 expect(panel.checked()).toBeNull();expect(panel.busy()).toBe(false);
});
it("never exposes the pilot on production",async()=>{
 const {fixture,panel,fetcher}=setup("https://learn-step.dev");
 await panel.check();expect(fetcher).not.toHaveBeenCalled();expect(fixture.nativeElement.querySelector("details")).toBeNull();
});

it("invalidates prior account consent synchronously before Angular effect runs",async()=>{
 const {panel,account,fetcher}=setup();
 fetcher.mockImplementation(async()=>Response.json({...status,consent:true}));
 await panel.check();expect(panel.checked()?.consent).toBe(true);
 account.set("B".repeat(43));
 expect(panel.checked()).toBeNull();
 await panel.ask();await panel.revoke();await panel.accept();
 expect(fetcher).toHaveBeenCalledTimes(1);
});
