import {signal} from "@angular/core";
import {TestBed} from "@angular/core/testing";
import {afterEach,expect,it,vi} from "vitest";
import {RunBenefitComponent} from "./run-benefit.component";
import {LocalTutorService} from "../../core/services/local-tutor.service";
import {LearnerStorageService} from "../../core/services/learner-storage.service";
import {AppearancePreferencesService} from "../../core/services/appearance-preferences.service";
const context={track:"js",concept:"for loop",conceptEn:"Loop",task:"for loop",lessonFact:"",submission:"for(let i=0;i<3;i++) console.log(i)"};
afterEach(()=>TestBed.resetTestingModule());
it("renders useful explanation without inference and only reviews on explicit action",async()=>{
 const status=signal({enabled:true,profile:"balanced"}),pick=vi.fn(async()=>1);
 TestBed.configureTestingModule({imports:[RunBenefitComponent],providers:[
  {provide:LocalTutorService,useValue:{status,pick}},
  {provide:LearnerStorageService,useValue:{activeProfile:()=>({ok:true,value:{profile:{id:"default"}}})}},
  {provide:AppearancePreferencesService,useValue:{locale:()=>"en",text:(_ar:string,en:string)=>en}}
 ]});
 const fixture=TestBed.createComponent(RunBenefitComponent);
 fixture.componentRef.setInput("context",context);fixture.detectChanges();
 expect(fixture.nativeElement.querySelector("[data-run-benefit]").textContent.trim()).not.toBe("");
 expect(pick).not.toHaveBeenCalled();
 await fixture.componentInstance.choose();fixture.detectChanges();
 expect(pick).toHaveBeenCalledTimes(1);
 await fixture.componentInstance.choose();expect(pick).toHaveBeenCalledTimes(1);
 fixture.componentRef.setInput("context",{...context,submission:"for(let i=0;i<2;i++) console.log(i)"});fixture.detectChanges();
 expect(fixture.nativeElement.querySelector("[data-run-benefit]").getAttribute("data-source")).toBe("rules");
 status.set({enabled:true,profile:"advanced"});fixture.detectChanges();
 await fixture.componentInstance.choose();expect(pick).toHaveBeenCalledTimes(1);
});
