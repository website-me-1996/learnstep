import { expect, it } from "vitest";
import { adviceFor, attemptInput } from "./attempt-coach.component";

const failed = {
  profile: "learner-abc",
  track: "html",
  kind: "syntax",
  line: 7,
  task: "Close the element",
  excerpt: "a".repeat(500)
};

it("keeps learner identifiers out of the bounded on-device hint request", () => {
  const data = attemptInput(failed);
  expect(data.excerpt.length).toBe(300);
  expect(data.options).toHaveLength(3);
  expect(data.evidence.line).toBe(7);
  expect(JSON.stringify(data)).not.toContain(failed.profile);
});

it("uses the failed line, error category and track for the candidate hints", () => {
  expect(adviceFor(failed)[2][1]).toContain("line 7");
  expect(adviceFor({ ...failed, kind: "name", track: "database" })[0][1]).toContain("name");
  expect(adviceFor({ ...failed, track: "database", kind: "incomplete" })[0][1]).toContain("row");
  expect(adviceFor({ ...failed, kind: "concept" })[2][1]).toContain("choice");
  expect(adviceFor({ ...failed, kind: "constructor" })[0][1]).toContain("difference");
});

it("keeps every selectable hint anchored to the actual failure, never a stale task", () => {
  const actual = { ...failed, observed: ["راجع id في السطر 7", "Check the id on line 7"] as const };
  for (const pair of adviceFor(actual)) expect(pair[1]).toContain("Check the id on line 7");
  const next = { ...actual, observed: ["راجع color", "Check the color"] as const };
  expect(adviceFor(next)[0][1]).toBe("Check the color");
  expect(JSON.stringify(attemptInput(next))).not.toContain("Check the id");
});

it("passes selected language and localized evidence", () => {
  const ar = attemptInput(failed, "ar");
  expect(ar.language).toBe("ar");
  expect(ar.options[2]).toContain("السطر 7");
  expect(attemptInput(failed, "en").options[2]).toContain("line 7");
});

it("uses a targeted second hint on each track and pinpoints exact code typos", () => {
  const sql = adviceFor({ ...failed, track: "database", kind: "incomplete" });
  expect(sql[0][1]).toContain("SQL");
  expect(sql[0][1]).not.toContain("method body");
  const css = adviceFor({ ...failed, track: "css", kind: "incomplete" });
  expect(css[0][1]).toContain("selector");
  const js = adviceFor({ ...failed, track: "js", kind: "output", observed: ["المتغير sum يستبدل قيمته بدل تجميعها", "The accumulator sum is overwritten"] });
  expect(js[0][1]).toContain("accumulator sum");
  expect(js[1][1]).toContain("before and after one iteration");

  const typo = adviceFor({
    profile: "learner-abc",
    track: "css",
    kind: "syntax",
    task: "Change background color",
    userCode: "div {\n  backgrund-color: blue;\n}",
    targetCode: "div {\n  background-color: blue;\n}"
  });
  expect(typo[0][0]).toContain("background-color");
  expect(typo[0][1]).toContain("Line 2");
});
