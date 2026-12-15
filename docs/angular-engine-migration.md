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
| C# Practice hint construction and narration validation | practice/csharp-hints.ts | Typed port, parity script added |
| C# Practice detailed diagnosis and runners | practice-csharp-coach.js, practice-runners.js | Retained for active callers; separate migration pending |
| Local AI model runtime | local-tutor.js, local-tutor-worker.js | Shared bundled worker; independent of scoring |
| Classic Practice | practice-ui.js | Compatibility route, not removed |

The new ports keep existing behavior, including imperfect legacy acceptance rules; parity is not proof that every possible program is correct. The Angular workspace verification compares both implementations on all file lessons, including valid formatting, empty, truncated, comment and altered candidates. HTML attribute tests compare both implementations and explicitly cover accepted extra classes and rejected event handlers. No existing content, saved progress, runtime or legacy release is deleted. Remove old modules only after their remaining callers migrate and the corresponding legacy/Angular browser and build checks pass.

## Legacy retirement gate
Run `npm run audit:legacy` against the checked-out candidate. Its JSON report lists literal filename references by caller role. It is a starting inventory, not proof of dead code. Keep legacy modules used by the classic fallback, shared execution or parity tests; no files are deleted by the audit. Require successful candidate and production-like tests before retiring any fallback.

## Audit result (2026-12-15)
The successful candidate verification at run 49450909240 listed incoming references for all 17 audited legacy/shared modules. `angular-answer.js`, `database-lesson-answer.js` and `practice-web-check.js` remain needed by the classic implementation or parity checks, and shared execution, storage, coaching and worker modules remain active. Do not delete them solely because the default route now uses TypeScript. The audit is a literal-reference inventory, not a full reachability proof. The isolated staging release gate remains mandatory. The packaging job previously hit Hub HTTP 429 after successfully verifying balanced weights; run 49450909240 successfully verified both profiles and their full SHA-256 digests. The new lock eliminates that repeated tree API request without weakening byte verification. Live staging still needs the exact candidate deployment.
