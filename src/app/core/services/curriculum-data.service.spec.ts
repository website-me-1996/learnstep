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
