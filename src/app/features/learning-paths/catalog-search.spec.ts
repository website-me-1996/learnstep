import { describe, expect, it } from "vitest";
import { filterLessons, filterTracks } from "./catalog-search";
import { readingPosition } from "../lessons/reading-position";

describe("Catalog and focused reading", () => {
  const lessons = [
    { id:"intro", title:"المقدمة", steps:[] },
    { id:"tags", title:"أَوَّل عنصر", skill:"HTML", steps:[] }
  ];
  it("matches Arabic variants and keeps original lesson positions", () => {
    expect(filterLessons(lessons,"اول html",s=>s)).toEqual([{lesson:lessons[1],index:1}]);
    expect(filterLessons(lessons,"٢",s=>s)[0].index).toBe(1);
  });
  it("includes localized titles, handles empty results and clears filters", () => {
    expect(filterLessons(lessons,"Introductory",()=>"Introductory")).toHaveLength(2);
    expect(filterLessons(lessons,"No match",s=>s)).toHaveLength(0);
    expect(filterLessons(lessons," ",s=>s)).toHaveLength(2);
  });
  it("searches both catalog languages and preserves punctuation", () => {
    const courses = [{track:"csharp" as const, title:"برمجة", titleEn:"C#", description:"",descriptionEn:"",totalLessons:117}];
    expect(filterTracks(courses,"برمجة c#")).toEqual(courses);
    expect(filterTracks(courses,"c++")).toHaveLength(0);
  });
  it("opens only valid one-based step links", () => {
    expect(readingPosition("3",3)).toBe(2);
    for (const v of [null,"0","-1","1.1","4","3x","99999999999999"]) expect(readingPosition(v,3)).toBe(0);
  });
});
