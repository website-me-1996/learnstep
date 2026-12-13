import { expect, it } from "vitest";
import { legacyPath, resumePath, returnToList } from "./navigation";

it("maps known legacy fragments without treating arbitrary paths as routes", () => {
  expect(legacyPath("courses")).toBe("/learning-paths");
  expect(legacyPath("CSharp")).toBe("/learning-paths/csharp");
  expect(legacyPath("practice/sql/student-filter")).toBe("/practice/sql/student-filter");
  for (const id of ["home","settings","progress","project","build-page"]) {
    expect(legacyPath(id)).toBe("/" + id);
  }
  for (const id of ["//example.com","practice/../home","practice/a/b/c","section","lesson"]) {
    expect(legacyPath(id)).toBeNull();
  }
});

it("resumes by exact lesson identifiers and advances a completed lesson in list order", () => {
  const lessons = [
    {id:"first",legacyId:"html:2",title:"First",steps:[]},
    {id:"second",legacyId:"html:9",title:"Second",steps:[]}
  ];
  const current = {kind:"lesson",track:"html",legacyId:"html:2",completed:false} as const;
  expect(resumePath(current,lessons)).toBe("/learning-paths/html/first");
  expect(resumePath({...current,completed:true},lessons)).toBe("/learning-paths/html/second");
  expect(resumePath({...current,legacyId:"html:9",completed:true},lessons)).toBe("/learning-paths/html");
  expect(resumePath(current,[lessons[0],lessons[0]])).toBe("/learning-paths/html");
  expect(resumePath({kind:"track",track:"angular",lessonId:"missing"},lessons)).toBe("/learning-paths/angular");
});

it("restores a return link only in a corresponding parent list", () => {
  expect(returnToList("/learning-paths/js","/learning-paths")).toBe(true);
  expect(returnToList("/learning-paths/js/one","/learning-paths/js")).toBe(true);
  expect(returnToList("/practice/sql/a","/practice/sql")).toBe(true);
  expect(returnToList("/practice/web/b","/practice")).toBe(true);
  expect(returnToList("/build-page","/practice/web")).toBe(true);
  expect(returnToList("/practice/sql/a","/practice/js")).toBe(false);
  expect(returnToList("/learning-paths/html/id","/learning-paths/css")).toBe(false);
});
