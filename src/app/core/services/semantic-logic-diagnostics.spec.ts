import { describe, expect, it } from "vitest";
import { diagnoseCodeAttempt } from "./native-code-diagnostics";
import { buildReexplanations, isReexplainRequest } from "./reexplain";

describe("Deep semantic logic diagnostics (JS / SQL / C#)", () => {
  it("diagnoses common JavaScript semantic logic mistakes with exact lines and bilingual tips", () => {
    const offByOneLen = diagnoseCodeAttempt({
      profile: "default",
      track: "js",
      kind: "output",
      task: "Sum array items",
      userCode: "for (let i = 0; i <= items.length; i++) {\n  total += items[i];\n}",
      targetCode: "for (let i = 0; i < items.length; i++) {\n  total += items[i];\n}"
    });
    expect(offByOneLen.ruleId).toBe("js-off-by-one-length");
    expect(offByOneLen.lineNumber).toBe(1);
    expect(offByOneLen.tier1[0]).toContain("undefined");
    expect(offByOneLen.tier1[1]).toContain("line 1");
    expect(offByOneLen.analogy).toBeDefined();

    const reversedLoop = diagnoseCodeAttempt({
      profile: "default",
      track: "js",
      kind: "output",
      task: "Count up to 5",
      userCode: "for (let i = 0; i < 5; i--) {\n  console.log(i);\n}",
      targetCode: "for (let i = 0; i < 5; i++) {\n  console.log(i);\n}"
    });
    expect(reversedLoop.ruleId).toBe("js-wrong-loop-direction");

    const lengthCall = diagnoseCodeAttempt({
      profile: "default",
      track: "js",
      kind: "syntax",
      task: "Get length",
      userCode: "const n = names.length();",
      targetCode: "const n = names.length;"
    });
    expect(lengthCall.ruleId).toBe("js-length-as-function");

    const constReassign = diagnoseCodeAttempt({
      profile: "default",
      track: "js",
      kind: "syntax",
      task: "Increment counter",
      userCode: "const count = 0;\ncount += 1;",
      targetCode: "let count = 0;\ncount += 1;"
    });
    expect(constReassign.ruleId).toBe("js-const-reassign");
    expect(constReassign.lineNumber).toBe(2);

    const missingCallbackReturn = diagnoseCodeAttempt({
      profile: "default",
      track: "js",
      kind: "output",
      task: "Double numbers",
      userCode: "const doubled = nums.map(n => { n * 2; });",
      targetCode: "const doubled = nums.map(n => { return n * 2; });"
    });
    expect(missingCallbackReturn.ruleId).toBe("js-callback-missing-return");

    const accOverwrite = diagnoseCodeAttempt({
      profile: "default",
      track: "js",
      kind: "output",
      task: "Accumulate sum",
      userCode: "let sum = 0;\nfor (let i = 0; i < nums.length; i++) {\n  sum = nums[i];\n}",
      targetCode: "let sum = 0;\nfor (let i = 0; i < nums.length; i++) {\n  sum += nums[i];\n}"
    });
    expect(accOverwrite.ruleId).toBe("js-accumulator-overwrite");

    const logVsReturn = diagnoseCodeAttempt({
      profile: "default",
      track: "js",
      kind: "output",
      task: "Return double",
      userCode: "function double(x) {\n  console.log(x * 2);\n}",
      targetCode: "function double(x) {\n  return x * 2;\n}"
    });
    expect(logVsReturn.ruleId).toBe("js-log-instead-of-return");

    const whileStuck = diagnoseCodeAttempt({
      profile: "default",
      track: "js",
      kind: "output",
      task: "While loop",
      userCode: "let i = 0;\nwhile (i < 3) {\n  console.log(i);\n}",
      targetCode: "let i = 0;\nwhile (i < 3) {\n  console.log(i);\n  i++;\n}"
    });
    expect(whileStuck.ruleId).toBe("js-while-no-update");
  });

  it("diagnoses common SQL semantic logic mistakes without false positives on quoted literals", () => {
    const aggInWhere = diagnoseCodeAttempt({
      profile: "default",
      track: "database",
      kind: "syntax",
      task: "Filter groups with count > 2",
      userCode: "SELECT Dept, COUNT(*) FROM Students WHERE COUNT(*) > 2 GROUP BY Dept;",
      targetCode: "SELECT Dept, COUNT(*) FROM Students GROUP BY Dept HAVING COUNT(*) > 2;"
    });
    expect(aggInWhere.ruleId).toBe("sql-agg-in-where");
    expect(aggInWhere.tier1[0]).toContain("HAVING");

    const limitBeforeOrder = diagnoseCodeAttempt({
      profile: "default",
      track: "database",
      kind: "syntax",
      task: "Top 3 scores",
      userCode: "SELECT Name FROM Students LIMIT 3 ORDER BY Score DESC;",
      targetCode: "SELECT Name FROM Students ORDER BY Score DESC LIMIT 3;"
    });
    expect(limitBeforeOrder.ruleId).toBe("sql-limit-before-order");

    const joinNoOn = diagnoseCodeAttempt({
      profile: "default",
      track: "database",
      kind: "output",
      task: "Join students and departments",
      userCode: "SELECT Name FROM Students INNER JOIN Departments;",
      targetCode: "SELECT Name FROM Students INNER JOIN Departments ON Students.DeptID = Departments.DeptID;"
    });
    expect(joinNoOn.ruleId).toBe("sql-join-missing-on");

    const selfSameOn = diagnoseCodeAttempt({
      profile: "default",
      track: "database",
      kind: "output",
      task: "Join tables",
      userCode: "SELECT * FROM Students JOIN Departments ON Students.DeptID = Students.DeptID;",
      targetCode: "SELECT * FROM Students JOIN Departments ON Students.DeptID = Departments.DeptID;"
    });
    expect(selfSameOn.ruleId).toBe("sql-self-same-on");

    const missingGroupBy = diagnoseCodeAttempt({
      profile: "default",
      track: "database",
      kind: "syntax",
      task: "Count students per department",
      userCode: "SELECT Dept, COUNT(*) FROM Students;",
      targetCode: "SELECT Dept, COUNT(*) FROM Students GROUP BY Dept;"
    });
    expect(missingGroupBy.ruleId).toBe("sql-missing-group-by");

    const impossibleRange = diagnoseCodeAttempt({
      profile: "default",
      track: "database",
      kind: "output",
      task: "Filter score range",
      userCode: "SELECT Name FROM Students WHERE Score > 90 AND Score < 50;",
      targetCode: "SELECT Name FROM Students WHERE Score > 50 AND Score < 90;"
    });
    expect(impossibleRange.ruleId).toBe("sql-contradictory-and");

    const wrongOrderDir = diagnoseCodeAttempt({
      profile: "default",
      track: "database",
      kind: "output",
      task: "Sort highest first",
      userCode: "SELECT Name FROM Students ORDER BY Score ASC;",
      targetCode: "SELECT Name FROM Students ORDER BY Score DESC;"
    });
    expect(wrongOrderDir.ruleId).toBe("sql-order-direction");

    const missingDistinct = diagnoseCodeAttempt({
      profile: "default",
      track: "database",
      kind: "output",
      task: "Unique cities",
      userCode: "SELECT City FROM Students;",
      targetCode: "SELECT DISTINCT City FROM Students;"
    });
    expect(missingDistinct.ruleId).toBe("sql-missing-distinct");

    // Quoted string containing SQL keywords must NOT trigger sql-aggregate-in-where
    const quotedSql = diagnoseCodeAttempt({
      profile: "default",
      track: "database",
      kind: "output",
      task: "Filter note text",
      userCode: "SELECT Name FROM Students WHERE Note = 'COUNT(*) > 2';",
      targetCode: "SELECT Name FROM Students WHERE Note = 'OK';"
    });
    expect(quotedSql.ruleId).not.toBe("sql-agg-in-where");

    // Aggregate inside a scalar/correlated subquery in WHERE is valid SQL and must NOT trigger sql-agg-in-where
    const subqueryAgg = diagnoseCodeAttempt({
      profile: "default",
      track: "database",
      kind: "output",
      task: "Filter using subquery count",
      userCode: "SELECT Name FROM Students WHERE (SELECT COUNT(*) FROM Orders) > 0;",
      targetCode: "SELECT Name FROM Students WHERE (SELECT COUNT(*) FROM Orders) > 1;"
    });
    expect(subqueryAgg.ruleId).not.toBe("sql-agg-in-where");

    // LIMIT inside a subquery followed by outer ORDER BY is valid SQL and must NOT trigger sql-limit-before-order
    const subqueryLimit = diagnoseCodeAttempt({
      profile: "default",
      track: "database",
      kind: "output",
      task: "Order top subquery rows",
      userCode: "SELECT Name FROM (SELECT Name, Score FROM Students LIMIT 5) AS top_rows ORDER BY Name;",
      targetCode: "SELECT Name FROM (SELECT Name, Score FROM Students LIMIT 3) AS top_rows ORDER BY Name;"
    });
    expect(subqueryLimit.ruleId).not.toBe("sql-limit-before-order");

    // Nested ORDER BY DESC in a subquery with ascending outer ORDER BY must NOT trigger sql-order-direction
    const nestedOrder = diagnoseCodeAttempt({
      profile: "default",
      track: "database",
      kind: "output",
      task: "Sort top rows ascending by name",
      userCode: "SELECT Name FROM (SELECT Name, Score FROM Students ORDER BY Score DESC LIMIT 5) t ORDER BY Name;",
      targetCode: "SELECT Name FROM (SELECT Name, Score FROM Students ORDER BY Score DESC LIMIT 3) t ORDER BY Name;"
    });
    expect(nestedOrder.ruleId).not.toBe("sql-order-direction");

    // Subquery SELECT DISTINCT must NOT trigger sql-missing-distinct on outer query
    const subqueryDistinct = diagnoseCodeAttempt({
      profile: "default",
      track: "database",
      kind: "output",
      task: "List students from distinct cities",
      userCode: "SELECT Name FROM Students WHERE City IN (SELECT DISTINCT City FROM Branches);",
      targetCode: "SELECT Name FROM Students WHERE City IN (SELECT DISTINCT City FROM ActiveBranches);"
    });
    expect(subqueryDistinct.ruleId).not.toBe("sql-missing-distinct");
  });

  it("diagnoses common C# semantic logic mistakes accurately", () => {
    const singleQuoteStr = diagnoseCodeAttempt({
      profile: "default",
      track: "csharp",
      kind: "syntax",
      task: "Print greeting",
      userCode: "Console.WriteLine('Hello');",
      targetCode: 'Console.WriteLine("Hello");'
    });
    expect(singleQuoteStr.ruleId).toBe("cs-single-quote-string");

    const lteLength = diagnoseCodeAttempt({
      profile: "default",
      track: "csharp",
      kind: "output",
      task: "Iterate array",
      userCode: "for (int i = 0; i <= nums.Length; i++) {\n  Console.WriteLine(nums[i]);\n}",
      targetCode: "for (int i = 0; i < nums.Length; i++) {\n  Console.WriteLine(nums[i]);\n}"
    });
    expect(lteLength.ruleId).toBe("cs-off-by-one-length");

    const intDiv = diagnoseCodeAttempt({
      profile: "default",
      track: "csharp",
      kind: "output",
      task: "Compute decimal average",
      userCode: "double avg = 5 / 2;",
      targetCode: "double avg = 5.0 / 2;"
    });
    expect(intDiv.ruleId).toBe("cs-int-division");

    const writeVsLine = diagnoseCodeAttempt({
      profile: "default",
      track: "csharp",
      kind: "output",
      task: "Print line",
      userCode: 'Console.Write("Hi");',
      targetCode: 'Console.WriteLine("Hi");'
    });
    expect(writeVsLine.ruleId).toBe("cs-write-vs-writeline");

    const missingReturn = diagnoseCodeAttempt({
      profile: "default",
      track: "csharp",
      kind: "syntax",
      task: "Return sum",
      userCode: "int Add(int a, int b) {\n  int s = a + b;\n}",
      targetCode: "int Add(int a, int b) {\n  return a + b;\n}"
    });
    expect(missingReturn.ruleId).toBe("cs-missing-return");

    // Valid double-quoted C# string containing single-quoted phrases must NOT trigger cs-single-quote-string
    const quotesInsideString = diagnoseCodeAttempt({
      profile: "default",
      track: "csharp",
      kind: "output",
      task: "Print note",
      userCode: `string note = "Don't say 'hello'";\nConsole.WriteLine(note);`,
      targetCode: `string note = "OK";\nConsole.WriteLine(note);`
    });
    expect(quotesInsideString.ruleId).not.toBe("cs-single-quote-string");

    // Valid TypeScript lowercase primitive `number` in Angular must NOT be flagged as a typo for `Number`
    const tsNumber = diagnoseCodeAttempt({
      profile: "default",
      track: "angular",
      kind: "incomplete",
      task: "Add price: number",
      userCode: "export interface Movie {\n  id: number;\n  title: string;\n}",
      targetCode: "export interface Movie {\n  id: number;\n  title: string;\n  price: number;\n}"
    });
    expect(tsNumber.kind).not.toBe("typo");
    expect(tsNumber.tier1[0]).not.toContain("`Number`");
  });

  it("handles nested braces, lexical shadowing, and unrelated helper functions without false positives", () => {
    // C# method with nested if { ... } followed by return must NOT trigger cs-missing-return
    const csNestedReturn = diagnoseCodeAttempt({
      profile: "default",
      track: "csharp",
      kind: "output",
      task: "Clamp positive value",
      userCode: "int Clamp(int x) {\n  if (x < 0) {\n    x = 0;\n  }\n  return x;\n}",
      targetCode: "int Clamp(int x) {\n  if (x < 0) { return 0; }\n  return x;\n}"
    });
    expect(csNestedReturn.ruleId).not.toBe("cs-missing-return");

    // JS .map callback with nested if { return ... } must NOT trigger js-callback-missing-return
    const jsNestedMap = diagnoseCodeAttempt({
      profile: "default",
      track: "js",
      kind: "output",
      task: "Transform positives",
      userCode: "const out = nums.map(x => {\n  if (x > 0) {\n    return x * 2;\n  }\n  return 0;\n});",
      targetCode: "const out = nums.map(x => x > 0 ? x * 2 : 0);"
    });
    expect(jsNestedMap.ruleId).not.toBe("js-callback-missing-return");

    // JS const shadowed by function parameter must NOT trigger js-const-reassign
    const jsShadowedParam = diagnoseCodeAttempt({
      profile: "default",
      track: "js",
      kind: "output",
      task: "Format title",
      userCode: "const title = 'hello';\nfunction format(title) {\n  title = title.trim();\n  return title;\n}",
      targetCode: "const title = 'hello';\nfunction format(t) {\n  return t.trim().toUpperCase();\n}"
    });
    expect(jsShadowedParam.ruleId).not.toBe("js-const-reassign");

    // JS const shadowed by object or class method parameter must NOT trigger js-const-reassign
    const jsObjectMethod = diagnoseCodeAttempt({
      profile: "default",
      track: "js",
      kind: "output",
      task: "Format via object method",
      userCode: "const title = 'x';\nconst formatter = {\n  format(title) {\n    title = title.trim();\n    return title;\n  }\n};",
      targetCode: "const title = 'x';"
    });
    expect(jsObjectMethod.ruleId).not.toBe("js-const-reassign");

    const jsClassMethod = diagnoseCodeAttempt({
      profile: "default",
      track: "js",
      kind: "output",
      task: "Format via class method",
      userCode: "const title = 'x';\nclass Formatter {\n  async format(title) {\n    title = title.trim();\n    return title;\n  }\n}",
      targetCode: "const title = 'x';"
    });
    expect(jsClassMethod.ruleId).not.toBe("js-const-reassign");

    // JS const shadowed inside block scope must NOT trigger js-const-reassign
    const jsShadowedBlock = diagnoseCodeAttempt({
      profile: "default",
      track: "js",
      kind: "output",
      task: "Block scope example",
      userCode: "const score = 10;\nif (true) {\n  let score = 5;\n  score += 1;\n}",
      targetCode: "const score = 10;\nconsole.log(score);"
    });
    expect(jsShadowedBlock.ruleId).not.toBe("js-const-reassign");

    // JS while loop mutating counter inside nested if { ... } must NOT trigger js-while-no-update
    const jsWhileNested = diagnoseCodeAttempt({
      profile: "default",
      track: "js",
      kind: "output",
      task: "Advance counter conditionally",
      userCode: "let i = 0;\nwhile (i < 5) {\n  if (true) {\n    i++;\n  }\n}",
      targetCode: "let i = 0;\nwhile (i < 5) { i += 2; }"
    });
    expect(jsWhileNested.ruleId).not.toBe("js-while-no-update");

    // Helper logger function alongside a returning function must NOT falsely trigger js-log-instead-of-return
    const jsHelperLogger = diagnoseCodeAttempt({
      profile: "default",
      track: "js",
      kind: "output",
      task: "Double number",
      userCode: "function log() { console.log('hi'); }\nfunction double(x) { return x * 3; }",
      targetCode: "function double(x) { return x * 2; }"
    });
    expect(jsHelperLogger.ruleId).not.toBe("js-log-instead-of-return");
  });
});

describe("Zero-hallucination multi-angle re-explanation", () => {
  it("builds 3 genuinely distinct, non-empty bilingual angles grounded in the diagnosis", () => {
    const attempt = {
      profile: "default",
      track: "js",
      kind: "output" as const,
      task: "Sum array items",
      userCode: "for (let i = 0; i <= items.length; i++) { total += items[i]; }",
      targetCode: "for (let i = 0; i < items.length; i++) { total += items[i]; }"
    };
    const diag = diagnoseCodeAttempt(attempt);
    const angles = buildReexplanations(attempt, diag);
    expect(angles).toHaveLength(3);
    expect(new Set(angles.map(a => a.text[0])).size).toBe(3);
    expect(new Set(angles.map(a => a.text[1])).size).toBe(3);
    for (const angle of angles) {
      expect(angle.text[0].length).toBeGreaterThan(20);
      expect(angle.text[1].length).toBeGreaterThan(20);
      // English angle must never leak Arabic characters
      expect(angle.text[1]).not.toMatch(/[\u0600-\u06FF]/);
    }
  });

  it("recognizes Egyptian Arabic and English re-explanation phrasing", () => {
    expect(isReexplainRequest("بسطها شوية")).toBe(true);
    expect(isReexplainRequest("اشرح بطريقة تانية")).toBe(true);
    expect(isReexplainRequest("لسه مش فاهم")).toBe(true);
    expect(isReexplainRequest("اديني مثال قريب")).toBe(true);
    expect(isReexplainRequest("explain another way")).toBe(true);
    expect(isReexplainRequest("still confused, simplify please")).toBe(true);
    expect(isReexplainRequest("الفرق بين padding و margin")).toBe(false);
    expect(isReexplainRequest("SELECT * FROM Students")).toBe(false);
  });
});
