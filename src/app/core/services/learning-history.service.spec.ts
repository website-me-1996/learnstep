import {TestBed} from "@angular/core/testing";
import {describe,it,expect} from "vitest";
import {LearningHistoryService} from "./learning-history.service";
import {LEARNER_STORAGE} from "./learner-storage.service";
import {historyKey,HISTORY_DAY} from "../../shared/models/learning-history";
const now=Date.UTC(2026,11,15,12);
function init(){const values=new Map<string,string>();TestBed.configureTestingModule({providers:[{provide:LEARNER_STORAGE,useValue:{getItem:(key:string)=>values.get(key)??null,setItem:(key:string,value:string)=>values.set(key,value)}}]});return {values,service:TestBed.inject(LearningHistoryService)};}
const attempt=(at:number,stepId:string,track="js")=>({kind:"attempt",at,track,lessonId:track+":0",stepId,passed:true});
describe("history capture and method selection",()=>{
 it("imports recent journal without attributing older events to the newly selected method",()=>{
  const {service,values}=init();
  expect(service.start("default","js","trace",now)).toBe(true);
  service.capture("default",JSON.stringify([attempt(now-HISTORY_DAY,"old"),attempt(now+1,"new")]),now+2);
  const saved=JSON.parse(values.get(historyKey("default"))!);
  expect(saved.rows.map((r:unknown[])=>r[7])).toEqual([null,"trace"]);
  service.capture("default",JSON.stringify([attempt(now+31*60000,"later")]),now+31*60000);
  expect(JSON.parse(values.get(historyKey("default"))!).rows.at(-1)[7]).toBeNull();
 });
 it("does not capture for another profile or attribute another track",()=>{
  const {service,values}=init();
  expect(service.start("learner-other","js","trace",now)).toBe(false);
  expect(service.start("default","js","trace",now)).toBe(true);
  service.capture("learner-other",JSON.stringify([attempt(now,"one")]),now);
  expect(values.has(historyKey("learner-other"))).toBe(false);
  service.capture("default",JSON.stringify([attempt(now,"one","html")]),now);
  expect(JSON.parse(values.get(historyKey("default"))!).rows[0][7]).toBeNull();
 });
 it("does not overwrite corrupted history",()=>{
  const {service,values}=init();
  values.set(historyKey("default"),"{");
  service.capture("default",JSON.stringify([attempt(now,"one")]),now);
  expect(values.get(historyKey("default"))).toBe("{");expect(service.saveWarning()).toBe("default");
 });
});