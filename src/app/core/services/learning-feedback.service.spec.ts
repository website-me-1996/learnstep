import { TestBed } from "@angular/core/testing";
import { describe, it, expect, vi } from "vitest";
import { LearningFeedbackService } from "./learning-feedback.service";
import { LEARNER_STORAGE } from "./learner-storage.service";
import { AppearancePreferencesService } from "./appearance-preferences.service";

const task={lessonId:"database:2",lessonIndex:2,stepId:"visual-sql",publicConcept:"Test",activity:"sql"};
function init() {
  const values=new Map<string,string>();
  TestBed.configureTestingModule({providers:[
    {provide:LEARNER_STORAGE,useValue:{getItem:(k:string)=>values.get(k)??null,setItem:(k:string,v:string)=>values.set(k,v)}},
    {provide:AppearancePreferencesService,useValue:{preferences:()=>({sound:false}),refreshStars:()=>{}}}
  ]});
  return {values,service:TestBed.inject(LearningFeedbackService)};
}
describe("Database feedback",()=>{
  it("deduplicates stars, records hints and respects mute",async()=>{
    const {service,values}=init();
    expect(await service.chime()).toBe(false);
    expect(service.database("default",task,false,undefined,1)).toBe("recorded");
    expect(service.database("default",task,true)).toBe("star");
    expect(service.database("default",task,true)).toBe("recorded");
    expect(JSON.parse(values.get("learnstep-stars-v1:default")!)).toHaveLength(1);
    expect(JSON.parse(values.get("learnstep-weekly-v1:default")!)[0]).toMatchObject({kind:"hint",stage:1});
  });
  it("celebrates a new award once across all six tracks",()=>{
    vi.useFakeTimers();
    try {
      const {service}=init();
      for(const track of ["html","css","js","database","csharp","angular"]){
        expect(service.record("default",track,task,false)).toBe("recorded");
        expect(service.celebrating()).toBe(false);
        expect(service.record("default",track,task,true)).toBe("star");
        expect(service.celebrating()).toBe(true);
        vi.advanceTimersByTime(1900);
        expect(service.record("default",track,task,true)).toBe("recorded");
        expect(service.celebrating()).toBe(false);
      }
    } finally {vi.useRealTimers();}
  });
  it("refuses stale profiles and unreadable journals",()=>{
    const {service,values}=init();
    expect(service.database("learner-x",task,true)).toBe("failed");
    expect(values.size).toBe(0);
    values.set("learnstep-weekly-v1:default","{");
    expect(service.database("default",task,true)).toBe("failed");
    expect(values.get("learnstep-weekly-v1:default")).toBe("{");
  });
});
