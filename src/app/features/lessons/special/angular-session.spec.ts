import { it,expect } from "vitest";
import { workspace } from "./angular-session";
import { matchesExpectedSnippet } from "./angular-snippets";

const initial={"app.ts":"initial"};
it("keeps the learner's project, baseline and playground independent",()=>{
  const original={version:1,progress:{custom:true},workspaces:{project:initial}};
  const s=workspace(original,"default",{},"one");
  s.playground["app.ts"]="edit";
  expect(s.project["app.ts"]).toBe("initial");
  expect(s.baseline["app.ts"]).toBe("initial");
  expect(s.progress["custom"]).toBe(true);
});
it("blocks foreign profiles, unsafe ZIP paths and unknown versions",()=>{
  const saved={version:1,progress:{},workspaces:{}};
  for(const change of [{learnerId:"other"},{version:3},{workspaces:{project:{"../outside.ts":"unexpected"}}}]){
    expect(()=>workspace({...saved,...change},"default",initial,"one")).toThrow();
  }
});
it("accepts equivalent formatting and rejects commented answers",()=>{
  expect(matchesExpectedSnippet('const a="ok"', "const a = 'ok';")).toBe(true);
  expect(matchesExpectedSnippet('<!-- <h1>Test</h1> -->',"<h1>Test</h1>")).toBe(false);
  expect(matchesExpectedSnippet("// const a=1","const a=1")).toBe(false);
  expect(matchesExpectedSnippet("  // done\n","// done")).toBe(true);
  expect(matchesExpectedSnippet("const s='// done'","// done")).toBe(false);
});
