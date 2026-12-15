import { provideHttpClient } from "@angular/common/http";
import { HttpTestingController, provideHttpClientTesting } from "@angular/common/http/testing";
import { TestBed } from "@angular/core/testing";
import { afterEach, beforeEach, expect, it } from "vitest";
import { firstValueFrom } from "rxjs";
import { CurriculumDataService } from "./curriculum-data.service";

let api: CurriculumDataService;
let http: HttpTestingController;
const url = "/curriculum/html-lessons.json";
const course = {track:"html", title:"HTML", description:"Markup", totalLessons:1,
  lessons:[{id:"a", title:"Intro", steps:[]}]};

beforeEach(() => {
  TestBed.configureTestingModule({providers:[provideHttpClient(), provideHttpClientTesting()]});
  api = TestBed.inject(CurriculumDataService);
  http = TestBed.inject(HttpTestingController);
});
afterEach(() => http.verify());

it("shares list and lesson reads, and evicts the previous course", () => {
  const titles: string[] = [];
  const load = () => api.loadCourse("html").subscribe(data => titles.push(data.title));
  load();
  load();
  http.expectOne(url).flush(course);
  load();
  expect(titles).toEqual(["HTML","HTML","HTML"]);
  api.loadCourse("css").subscribe();
  http.expectOne("/curriculum/css-lessons.json").flush({...course,track:"css"});
  load();
  http.expectOne(url).flush(course);
});

it("rejects an invalid response, retries and cancels abandoned requests", async () => {
  const bad = firstValueFrom(api.loadCourse("html"));
  http.expectOne(url).flush({...course,track:"css"});
  await expect(bad).rejects.toThrow("Invalid course");
  const abandoned = api.loadCourse("html").subscribe();
  const pending = http.expectOne(url);
  abandoned.unsubscribe();
  expect(pending.cancelled).toBe(true);
  const retry = firstValueFrom(api.loadCourse("html"));
  http.expectOne(url).flush(course);
  expect((await retry).track).toBe("html");
});

it("caches small completion metadata across subscribers and retries invalid data",async()=>{
 const tracks=["html","css","js","database","angular","csharp"];
 const valid={version:1,tracks:tracks.map(track=>({track,totalLessons:1,lessons:[{id:track,revision:2,steps:[]}]}))};
 const url="/assets/completion-index.json";
 const bad=firstValueFrom(api.loadCompletionIndex());http.expectOne(url).flush({version:1,tracks:[]});
 await expect(bad).rejects.toThrow("Invalid completion index");
 const a=firstValueFrom(api.loadCompletionIndex()),b=firstValueFrom(api.loadCompletionIndex());
 http.expectOne(url).flush(valid);
 expect((await a).length).toBe(6);expect(await b).toEqual(await a);
 expect(await firstValueFrom(api.loadCompletionIndex())).toEqual(await a);http.expectNone(url);
});
