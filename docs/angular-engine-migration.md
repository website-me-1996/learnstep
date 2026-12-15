# Angular engine migration

This is a staged compatibility migration, not a rewrite of every runner. All six course routes use Angular UI; the normal Practice route uses LabComponent, with classic=1 retaining the legacy host.

| Engine | Current Angular path | Migration status |
| --- | --- | --- |
| HTML attribute and syntax rules | web/html-answer-check.ts | Typed port; legacy reference retained |
| HTML/CSS/JS lesson comparison | web/web-check.ts | Native TS; Lezer parsers |
| Angular structural answer check | special/angular-answer.ts | Typed port; legacy reference retained |
| SQL visual lesson answers | database/database-lesson-answer.ts | Typed port; legacy reference retained; all 124 lessons covered by parity script |
| SQL plan and execution | database-lesson-plan.js, practice-runners.js | Existing SQLite execution retained; pending migration |
| C# lesson challenge evaluation | special/csharp-challenge.ts | Typed port; checks and reference alternatives compared with legacy |
| C# execution | csharp-runtime.js, csharp-dotnet-client.js | Shared runtime retained; Roslyn/.NET integration intact |
| Practice checking orchestration | practice/practice-check.ts | Typed SQL/C# checks, snippets and dispatch; parity benchmark added |
| Practice HTML/CSS checks and general feedback | practice/practice-web-check.ts, practice/practice-feedback.ts | Typed ports; parity benchmark expanded |
| Practice JS/Angular AST | practice/practice-script-check.ts | Port with private heterogeneous AST tuple slots; existing parity tests cover authored steps |
| Practice runners and C# coaching | practice-runners.js, practice-csharp-coach.js | Shared modules retained; pending |
| Local AI model runtime | local-tutor.js, local-tutor-worker.js | Shared bundled worker; independent of scoring |
| Classic Practice | practice-ui.js | Compatibility route, not removed |

The new ports keep existing behavior, including imperfect legacy acceptance rules; parity is not proof that every possible program is correct. The Angular workspace verification compares both implementations on all file lessons, including valid formatting, empty, truncated, comment and altered candidates. HTML attribute tests compare both implementations and explicitly cover accepted extra classes and rejected event handlers. No existing content, saved progress, runtime or legacy release is deleted. Remove old modules only after their remaining callers migrate and the corresponding legacy/Angular browser and build checks pass.
