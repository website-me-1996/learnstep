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

describe("Shared lesson agents",()=>{
  it("records real checks for every track without treating hints as attempts",()=>{
    const {service,values}=init();
    for(const track of ["html","css","js","database","angular","csharp"]){
      const key="khotwa-learning-agents-v1:default:"+track;
      service.record("default",track,task,false,"syntax",1);
      expect(values.has(key)).toBe(false);
      service.record("default",track,{...task,line:7},false,"syntax");
      expect(JSON.parse(values.get(key)!).efforts[0]).toMatchObject({passed:false,failures:1,line:7});
      service.record("default",track,task,false,"syntax");
      expect(JSON.parse(values.get(key)!).efforts[0].failures).toBe(2);
      service.record("default",track,task,true);
      expect(JSON.parse(values.get(key)!).efforts[0]).toMatchObject({passed:true,mastered:true,failuresBeforePass:2});
    }
    expect(service.record("learner-stale","html",task,true)).toBe("failed");
    expect(values.has("khotwa-learning-agents-v1:learner-stale:html")).toBe(false);
  });
  it("uses existing legacy evidence and keeps prediction attempts bounded",()=>{
    const {service,values}=init();
    const key="khotwa-learning-agents-v1:default:html";
    const existing={key:JSON.stringify(["old-lesson","old-step"]),passed:true,mastered:true,failures:0,failuresBeforePass:0};
    values.set(key,JSON.stringify({efforts:[existing],answers:[]}));
    const quiz={...task,activity:"predict",stepId:"quiz"};
    service.record("default","html",quiz,false,"concept");
    service.record("default","html",quiz,true);
    const saved=JSON.parse(values.get(key)!);
    expect(saved.efforts).toHaveLength(2);
    expect(saved.efforts[0]).toMatchObject(existing);
    expect(saved.answers).toHaveLength(1);
    expect(saved.answers[0].correct).toBe(false);
  });
  it("keeps a duplicate award silent and maps SQL partial evidence",()=>{
    const {service,values}=init();
    const chime=vi.spyOn(service,"chime").mockResolvedValue(false);
    service.database("default",task,false,"partial");
    expect(JSON.parse(values.get("learnstep-weekly-v1:default")!)[0].error).toBe("incomplete");
    expect(service.database("default",task,true)).toBe("star");
    expect(service.database("default",task,true)).toBe("recorded");
    expect(chime).toHaveBeenCalledTimes(1);
    expect(JSON.parse(values.get("learnstep-stars-v1:default")!)).toHaveLength(1);
  });
  it("does not reward a hint even when passed is accidentally true",()=>{
    const {service,values}=init();
    service.record("default","angular",task,true,undefined,1);
    expect(values.has("learnstep-stars-v1:default")).toBe(false);
  });
  it("does not award again for a verified historical alias",()=>{
    const {service,values}=init();
    const prior=JSON.stringify(["attempt","html","html-01-introduction","edit-0"],null,1);
    values.set("learnstep-stars-v1:default",JSON.stringify([prior]));
    expect(service.record("default","html",{...task,lessonId:"html:0",stepId:"edit-0"},true)).toBe("recorded");
    expect(JSON.parse(values.get("learnstep-stars-v1:default")!)).toEqual([prior]);
    expect(service.record("default","html",{...task,lessonId:"html:0",stepId:"edit-1"},true)).toBe("star");
  });
});
