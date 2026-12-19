# Angular Migration Progress

Last updated: 2026-12-13
Working branch: `feature/angular-migration`

## Current status

**Status: Angular foundation complete; vertical feature migration in progress.** The production-capable application remains Vite/JavaScript. Angular supports a bilingual home/catalog/reading flow, a read-only active-profile progress summary with the existing deterministic weekly assessment/practice-plan logic, an appearance settings route, and a native practice catalog and guided web project. The home now resolves saved lesson positions against real legacy IDs for HTML/CSS/JavaScript/database and moves to the next listed lesson after completion; Legacy special records without IDs open track lists. New records resume by validated lesson ID. Web editors and database sessions are interactive. Web and database lessons support explicit completion. Full editor parity, tinker launch and automated Angular CLI validation remain pending. Individual labs default to Angular with shared checkers and an optional legacy view. Full project parity is pending. Home activities now persist locally, and workspace persistence is connected to Angular course lessons. No production deployment, D1 mutation, domain change, PR, or Cloudflare configuration change has been performed.

## Completed

- [x] Preserved the original non-Git working directory without deleting or replacing files.
- [x] Cloned the GitHub repository into a separate directory and verified its Git metadata and remote.
- [x] Archived the three local-only differences separately; they were not blindly merged into the clone.
- [x] Created and pushed `backup/pre-angular-migration` and `pre-angular-migration-v1` at `967336032c8a1c77ce088db600d72ce616a04cf8`.
- [x] Created and pushed `feature/angular-migration` from `main`.
- [x] Carried forward the dependency-security change in commit `8df0e36fde5cc88b0abfb4b2ca6fd9797416df39`.
- [x] Backed up the remote course D1 database and deployment settings outside the repository. The D1 export restored and verified the expected six track counts.
- [x] Recorded the actual architecture, feature inventory, migration plan, and rollback safeguards in `docs/`.
- [x] Corrected the README's claim that the production application is already Angular.
- [x] Added an isolated Angular 22 CLI application using standalone components, strict TypeScript, lazy routes, and a separate output directory.
- [x] Added typed curriculum parsing/data access and build-time validation for all six mirrored curriculum files; lesson content remains in the original JSON files.
- [x] Implemented read-only course catalog, track lesson lists, and lesson pages with explicit loading/error states; no legacy progress, editor, practice, or AI behavior was replaced.
- [x] Added an explicit not-found route instead of silently redirecting unknown paths.
- [x] Updated the README and migration documents to distinguish the Angular preview from the current Vite app.
- [x] Added a read-only Angular adapter for legacy learner profiles and profile-scoped state/growth/profile records; malformed and blocked storage return explicit errors, and the adapter cannot write.
- [x] Added an isolated Angular workspace persistence adapter matching IndexedDB database `khotwa-angular-workspaces-v1` (version 1, store `profiles`) and localStorage fallback prefix `khotwa-angular-workspace-v1:`. The service is not connected to UI yet.
- [x] Added typed models for the verified Angular workspace v1 envelope, progress fields, and file collections. Unknown extension fields remain permitted and database reads remain `unknown` pending runtime validation; tests assert the complete envelope and extension fields survive writes.
- [x] Migrated the existing six-field appearance settings contract, including applying theme, font, size, line spacing, language direction, and sound preference without touching learner progress.
- [x] Added the Angular settings route with the legacy star-based theme/font unlock thresholds and persistence to `learnstep-preferences-v1`.
- [x] Reused the published English curriculum translation packs and original text-key algorithm for course titles, lesson lists, and reading pages. Translation failures remain visible while original curriculum content stays available.
- [x] Extended the read-only learner data adapter to expose profile-specific star and weekly records without changing their keys.
- [x] Added a lazy `/progress` view for recorded lesson/example/correction/minute counters, deduplicated valid stars, and a seven-day local-date activity chart. Empty days show zero; known seeded counters are suppressed and malformed/unavailable records are reported.
- [x] Added a typed Angular bridge to the current weekly coach for its validated event cleanup, evidence-based assessment, and deterministic practice plan. It does not duplicate the recommendation rules, alter learner records, or expose the coach's local-only fingerprint.
- [x] Added lazy Angular practice routes and a compatibility host for the existing bilingual exercise list and guided practice engine. Legacy `#practice/...` links are translated to Angular paths, and an Angular-specific SQLite worker/WASM asset path keeps SQL exercises functional without changing the existing Vite worker default; this remains a transitional bridge, not Angular-native feature parity.
- [x] Connected `/build-page` and legacy `#build-page` links to the existing guided web-project engine through the same compatibility host. The engine is loaded only when requested, keeps its existing guided-build storage key and checking logic, and can navigate back to web practice.
- [x] Added a lazy `/home` dashboard backed by the actual six-track catalog and the existing read-only learner progress service. The root route and Angular brand now open it; it shows explicit loading/error states and adds no writes or sample curriculum.
- [x] Added a typed, read-only resume adapter for legacy profile state. HTML/CSS/JavaScript/database positions resolve only through an exact curriculum `legacyId`; completed positions advance to the next real lesson, final completion opens the track list, and malformed/out-of-range/unmatched records show explicit errors. Angular/C# positions open only their track list because `resumeSpecial` stores a title/step but no stable lesson ID. The destination is clearly marked read-only and no learner data is written.
- [x] Added read-only typed projections for legacy state counters/lesson positions, growth completion IDs used by resume, and profile-card fields using limits from the old runtime. Raw unknown fields remain attached to the projections; the generic storage reader and unconsumed growth/state fields remain `unknown`.
- [x] Added `LearnerCsharpProgressService` and a typed local v1 record parser for `steplearn-csharp-v1:${profileId}`. It scopes reads through the registered learner, honors the current lesson revisions, retains eligible local code/input drafts, and exposes the untouched raw record; it performs no writes and is not connected to the Angular UI.
- [x] Added `LearnerGrowthService` read-only projections for the existing daily challenge, curiosity idea queue, tinker snapshots, project parts, and local project data. It preserves the raw growth record and applies the old runtime's supported courses, item counts, and field limits; it does not migrate or connect those interactions to Angular.
- [x] Added standalone `SavedProjectDataComponent` to `/home`. It displays actual active-profile project parts, tasks, note, page section, and validated local gallery; it is strictly read-only, with explicit storage errors and no editor/write behavior.
- [x] Added typed `ProgressSyncPayload`/result models and an Angular `ProgressSyncService` facade over the existing AES-GCM client. Creating a session performs no network request and stores no link code; callers must explicitly invoke `session.sync`. Encryption, merging, and revision retries remain in the tested legacy client. The adapter is not wired to UI.

## Verification baseline

Historical earlier results and baselines:

- `npm run build`: passed; course data validation covered 614 lessons.
- `npm audit`: zero reported vulnerabilities after the dependency update.
- Targeted test subset: 21/21 passed in the prior checkpoint.
- Historical baseline run on `main` before the dependency update: 1,385/1,402 passed and 17 failed. These were test-harness portability/fixture issues; see the current verification results below.
- The dependency update increased two generated WASM files to approximately 26.8 MB and 28.35 MB. Re-measure after Angular build splitting and before any deployment.

Baseline refresh on 2026-12-13, starting from clean commit `9a5a12f` on `feature/angular-migration`:

- Toolchain: Node `v26.12.1`, npm `11.20.0`, Vite `7.3.7`. The local Node version satisfies Angular CLI 22; `.nvmrc` and deployment Node 20 configuration were not changed.
- `npm test`: passed, 1,445/1,445.
- `npm run test:csharp`: passed, 809/809.
- `npm run test:angular`: passed, 36/36 across 8 test files.
- `npm run typecheck:angular`: passed.
- `npm run build:angular`: passed; initial production bundle 287.65 kB raw / 76.26 kB estimated transfer. The existing CommonJS warning for `sql.js` remains.
- `npm run build`: passed; Vite verified all 614 lessons in six tracks (`9,863,381` to `8,044,237` bytes before compression). Existing warnings remain for the 788.45 kB chunk and optional model WASM assets of 26,861.78 kB and 28,352.89 kB.
- Build outputs were generated in ignored output directories; the tracked worktree remained clean. No deployment, D1 write, or production setting was changed.

Current results after the Angular preview changes:

- `npm run angular:catalog`: passed; all six source tracks were validated and catalog metadata generated.
- `npm run test:angular`: passed, 56/56 tests across 15 files after adding the read-only saved-project component.
- Browser smoke check on an isolated `127.0.0.1:4302` origin with synthetic growth data rendered the saved project title, task, project part/code, and gallery image/alt text. At a 375 CSS-pixel viewport, document width was 360 pixels with no horizontal overflow; the synthetic record was removed afterward.
- `npm run test:csharp`: passed, 809/809 focused curriculum, progress-storage, runtime, and coaching tests; all 117 C# lessons passed strict validation.
- `npm run typecheck:angular`: passed with strict templates and lazy feature chunks after adding the saved-project component.
- `npm run build:angular`: passed; latest initial production bundle 287.82 kB raw / 76.36 kB estimated transfer. Home is a separate lazy 32.48 kB chunk (7.84 kB estimated transfer); progress is 12.57 kB / 3.22 kB, practice is 428.58 kB / 115.84 kB, guided web builder 9.97 kB / 3.76 kB, a shared chunk 108.56 kB / 34.66 kB, and the SQLite worker 59.20 kB / 18.38 kB. The 688,280-byte SQLite WASM is copied to `assets/sql-wasm-browser.wasm`. Angular reports the existing `sql.js` CommonJS optimization warning; the home component style budget passes. Translation packs are copied as static assets and loaded for selected tracks. Output is `build/angular-app`.
- `npm run test:sync`: passed, 5/5 legacy sync tests covering encrypted bytes at rest, revision conflict retries, merge behavior, preservation of local drafts, and snapshot/import isolation across two learner profiles. Node printed its existing experimental localStorage warning; there were no test failures.
- `npm test`: passed, 1,446/1,446 after adding profile-scoped sync snapshot/import coverage.
- `npm run build`: passed after the latest data-access changes; Vite verified all 614 lessons across six tracks. Existing Vite chunk-size and optional model WASM warnings remain.
- Real-browser workspace storage check: bundled the actual `IndexedDbWorkspaceDatabase` source and ran it on an isolated `127.0.0.1:4337` origin. Initial version-1 open/store creation, `learnerId` key path, complete record save/read, restore through a second adapter, profile isolation, IndexedDB precedence, and fallback removal after a successful write all passed; the temporary database was deleted. This did not test real quota exhaustion or legacy learner-record writes.
- Workspace failure test: Angular unit tests simulate an IndexedDB write failure followed by localStorage `QuotaExceededError`; the adapter returns `storage-unavailable` rather than reporting a successful save. This is not a real browser quota-exhaustion test.
- `npm run build`: passed; Vite production output and curriculum publication completed, verifying all 614 lessons in six tracks. The latest baseline is 788.45 kB for the largest chunk and includes two large optional model WASM assets (26,861.78 kB and 28,352.89 kB).
- `npm audit`: zero reported vulnerabilities after updating Vitest to 5.1.2.
- Browser smoke check: all six tracks displayed the expected lesson counts; the HTML track listed 54 lessons and its first lesson opened from the real JSON. An invalid URL produced an explicit 404 page. At the measured 312 CSS-pixel viewport, document width also remained 312 pixels (no horizontal overflow). This verifies the Angular preview only, not the legacy application.
- Browser settings/localization check on an isolated local origin: persisted preferences loaded as English/LTR, Ocean theme, system font, and large text; the HTML catalog title, first lesson, and lesson content rendered from existing English packs. Reset restored Arabic/RTL and the classic theme. At 300 CSS pixels, document width remained 300 pixels. Test-origin preference data was cleared afterward.
- Browser progress check on an isolated local origin: temporary profile records rendered the expected counters and activity. Synthetic attempts exercised the existing weekly coach in Arabic and English, including repeated-error analysis and a deterministic five-minute plan; the 320-pixel viewport had no horizontal overflow in either direction. Temporary records and preferences were restored afterward.
- `npm test`: passed, 1,445/1,445 tests. The formerly failing layout tests now normalize Windows CRLF before extracting JavaScript and unhide the lesson region before measuring responsive controls; production application behavior was not changed by this test-harness fix. Repeated as part of the 2026-12-13 baseline refresh above.
- `npm run test:csharp`: passed, 809/809 focused curriculum, runner, and coaching tests.
- Home browser checks: production configuration loaded six real courses totaling 614 lessons and the active-profile summary; selecting English rendered the published English titles and LTR layout. At a 320 CSS-pixel viewport, document and viewport widths both measured 305 pixels. A before/after comparison confirmed the home view did not write localStorage, and temporary language preferences were restored. Legacy `/#build-page` and `/#practice/web` links continued to resolve after changing the root route.
- Resume browser check on isolated `localhost:4210`: a real saved `html:0` position opened `/learning-paths/html/html-01-introduction`; marking it complete selected the actual next lesson `/learning-paths/html/html-02-editors`. The saved state remained unchanged, and the temporary test-origin keys were removed afterward.
- Practice bridge checks: `npm run test:angular` passed (28/28), `npm run typecheck:angular` passed, and the full suite includes a test for platform-specific SQLite worker injection. Direct `/practice/sql/student-filter` browser checks against both dev and production configurations confirmed the WASM asset is served, a valid query returns six rows and advances, and malformed SQL produces targeted feedback without advancing. Temporary test-origin localStorage was restored after the production browser checks.
- Guided project bridge checks: production-configured browser tests opened `/build-page` directly and via legacy `/#build-page`, followed the real practice-catalog link into the builder and returned to practice, and completed its actual first planning choice. Existing build state and progress records were restored after the test.
- Learner-storage tests use an in-memory read-only fixture and cover default/profile keys, malformed data, and storage exceptions.
- Workspace storage tests verify IndexedDB-first reads, fallback reads/writes, profile-key isolation, full record preservation, fallback cleanup ordering, malformed data, and storage/quota errors.
- Appearance tests cover legacy field normalization, active-profile star thresholds, fallback for locked saved choices without discarding the stored selection, root theme/language application, persistence, and quota failures.

Angular CLI 22 requires Node `^22.22.3 || ^24.15.0 || >=26.0.0`; repository `.nvmrc` and Netlify Node 20 settings are intentionally unchanged. Passing the test suite does not establish feature parity or deployment readiness.

## Unverified / blocked facts

- [ ] Authoritative production host and current live deployment commit.
- [ ] Whether the repository's Netlify or Vercel configuration matches the active production project.
- [ ] A verified preview/staging deployment target with isolated environment variables.
- [ ] Legacy learner-storage write compatibility and end-to-end migration; the general learner-state adapter remains read-only.
- [ ] Full growth dashboard, progress-sync UI/consent/import flow, skill-growth analytics, optional local-AI coaching, and expanded weakness-remediation parity. `ProgressSyncService` currently provides only an unconnected typed facade; the deterministic weekly summary and evidence-based plan reuse the existing coach logic.
- [ ] Verify actual quota-limited browser behavior and any required IndexedDB version upgrades; unit tests currently simulate quota failure. Then wire workspace storage to a UI feature without changing its schema or fallback contract.
- [ ] Complete daily-challenge and curiosity integrations; restore exact Angular/C# lesson and step positions only after a stable ID mapping is verified. The current saved-position bridge is read-only and the lesson reader does not restore editor drafts or write progress.
- [ ] Replace the practice/build compatibility host incrementally with Angular-native data, editor, runner, hint, and progress components; verify each track before marking parity complete. Current practice routes still use legacy engines.
- [ ] Parity for interactive learning, progress, practice, projects, complete settings (including sound/AI/sync), editors, AI, and offline behavior.
- [ ] Automated end-to-end, accessibility, and visual-regression suites for Angular features.

Cloudflare DNS/edge presence alone does not prove that Pages or Workers serve the site. The Cloudflare account inspection did not identify a matching Pages project or Worker. Do not infer the deployed commit from the backup tag.

## Files changed in the documentation checkpoint

- Earlier documentation checkpoint: `README.md`, `AGENTS.md`, `docs/CURRENT_ARCHITECTURE.md`, `docs/FEATURE_INVENTORY.md`, `docs/MIGRATION_PLAN.md`, `docs/MIGRATION_PROGRESS.md`, `docs/ROLLBACK.md`.
- Added `docs/ANGULAR_MIGRATION_HANDOFF.md` as an ordered implementation checklist for a future agent; `AGENTS.md` now points contributors to it before migration work.
- Current implementation slices: `src/app/features/home/components/saved-project-data.component.ts` and tests; `src/app/shared/models/learner-growth.ts` and `src/app/core/services/learner-growth.service.ts` with read-only parser/adapter tests; `src/app/shared/models/learner-csharp-progress.ts` and `src/app/core/services/learner-csharp-progress.service.ts` with parser/adapter tests; `src/app/shared/models/learner-records.ts` and tests, consumed by `src/app/core/services/learner-progress.service.ts` and `src/app/core/services/learner-resume.service.ts`; `src/app/shared/models/angular-workspace.ts` and `src/app/core/services/angular-workspace-storage.service.ts` with preservation tests; `progress-sync-client.d.ts`, `src/app/shared/models/progress-sync.ts`, and `src/app/core/services/progress-sync.service.ts` with isolated tests; earlier practice, progress, home, and resume slices remain as listed above.

## Angular migration implementation on the development branch

- `.gitignore`, `package.json`, `package-lock.json`
- `angular.json`, `tsconfig.json`, `tsconfig.app.json`, `tsconfig.spec.json`
- `scripts/generate-angular-catalog.mjs`
- `src/` Angular app, curriculum models/data service, lazy routes, read-only pages, and focused tests
- `src/app/core/services/learner-storage.service.ts` and isolated adapter tests
- `src/app/core/services/angular-workspace-storage.service.ts` and isolated persistence tests
- `README.md`, `AGENTS.md`, `docs/CURRENT_ARCHITECTURE.md`, `docs/FEATURE_INVENTORY.md`, `docs/MIGRATION_PLAN.md`, `docs/MIGRATION_PROGRESS.md`

## Next actions

1. Keep the historical 17 baseline failures documented as historical; the current full suite passes.
2. Complete typed projections for remaining state/growth/profile fields and other local progress records without dropping unknown fields; connect neither growth nor C# readers nor workspace persistence to UI until data-preservation and error handling are verified.
3. Profile-scoped sync snapshot/import compatibility is now tested against isolated synthetic learner records. Before connecting `ProgressSyncService`, design an explicit-consent Angular flow and test profile switching, link-code privacy, encrypted transport, merge conflicts, and storage failures; do not connect it to UI yet.
4. Complete special-track activity context, tinker launch, sound and celebration parity.
5. Establish stable Angular/C# lesson identifiers before attempting exact legacy resume; keep the existing track-list fallback until verified.
6. Replace the practice/build compatibility host incrementally with Angular-native data, editor, runner, hint, and progress components; verify each track before marking parity complete.
7. Add and verify remaining interactive features in small vertical slices before marking any inventory item complete.
8. Keep all external publication and production changes behind an explicit approval gate.

## 2026-12-13 · Home activities

- Added learner-activity.service.ts and its spec, home-activity.component.ts/html/css, and wired home-page.component.ts/html. Kept generic readers unchanged. Writes use fresh raw records, a profile check, Web Locks where available, and best-effort rollback across localStorage keys. Legacy tabs do not share the lock. No cloud writes. Prompts are localized adaptations. Precise special-track resume, opening saved ideas in an editor, and rewards remain open.
- Node 24.24.0. After native ONNX download timed out, ONNXRUNTIME_NODE_INSTALL=skip npm ci --prefer-offline --no-audit --no-fund succeeded. npm run angular:catalog, npm run typecheck:angular, npm run build:angular (sql.js warning), npm run test:angular (63 passed), npm run build (614 lessons, large chunks), npm test (1442 passed, 1 Edge layout skip). Local Chromium 375px with synthetic data verified add idea, submit, expand project part and reload without overflow. Native inference not tested.

## 2026-12-13 · Search and step links

- Updated learning-paths-page and track-lessons-page (TS/templates), added catalog-search.ts, search.css, catalog-search.spec.ts and reading-position.ts, updated lesson-reading-page (TS/template/CSS). Filters retain source order. Reader URL steps are independent of assessment, completion and progress.
- npm run typecheck:angular, npm run test:angular (67 passed), npm run build:angular (sql.js warning). Chromium on local production output: checked catalog filtering, all six source counts, lesson ID search, first lesson step 2, reload, all steps and Back for each track at Arabic 375 and English 1024 px. No horizontal overflow on those lesson samples. Full visual comparisons and interactive lesson parity remain pending.

## 2026-12-13 · Interactive database sessions

- Lesson reader TS/HTML now defers the standalone database-session component (TS/HTML/CSS/spec and database-types.ts/database-engine.d.ts). Keeps existing binding, checks, SQL worker and per-profile visual records. No overall completion writes, stars, journal integration, tutor requests, or solution reveal. Existing solution-only answers need verification before proceeding. Production unchanged.
- npm run typecheck:angular, npm run build:angular (sql.js warning), npm run test:angular (71 passed). On local production output, Chromium 375px visited all 124 database lessons and accepted 264 reference responses generated from the existing engine (151 choices, 28 cells, 37 predictions, 48 SQL). Also rejected an incorrect choice and an unknown SQL column, restored that SQL draft after reload, and checked viewport width after each correct answer. This checks UI integration with the engine, not independent semantic validation of its content.

## 2026-12-13 · Web drafts and previews

- Updated learner-activity.service.ts/spec, home-page.component.ts/spec, curriculum.ts, lesson-reading-page.component.ts/html/css, and added lessons/web editor and preview files. Explicit saves compare the original draft and base revision. Use manual Run for local previews. The HTML/CSS frame disables scripts and the JS frame permits scripts without same-origin. Preview fixtures are a subset. No JS execution timeout, full runtime isolation audit, automatic grading or lesson completion. Step hints are authored content only.
- npm run typecheck:angular, npm run test:angular (76 passed), npm run build:angular (sql.js warning, 302.87 kB initial and 421.48 kB deferred web editor). Chromium at 375px edited, ran and checked a heading, CSS computed color, and JS console output in the first lesson of each web track. Confirmed save, reload and hint reset after advancing in each.

## 2026-12-13 · Profile management

- Added profile-manager.service.ts/spec and updated settings-page.component.ts/html/css. Create and select local profiles through Settings. Reload after activation to refresh cached clients. No delete, sync or remote data changes.
- npm run typecheck:angular, npm run test:angular (79 passed), npm run build:angular (sql.js warning). Local Chromium 375px created a synthetic profile, stored an idea, switched back to default and checked isolation and layout. Simultaneous changes from other tabs during practice remain unverified.

## 2026-12-13 · Database feedback and sound

- Added learning-feedback.service.ts/spec and weekly-coach-legacy.d.ts journal binding. Updated database-session.component.ts/html/spec, database-types.ts, lesson-reading-page.component.html, home-activity.component.ts, settings-page.component.ts/html, handoff and inventory. Uses existing local weekly journal rules and reward IDs. No student SQL is sent to an external model. A failed ledger write can leave a saved scene without a reward and produces a warning.
- npm run typecheck:angular, npm run test:angular (81 passed in 21 files), npm run build:angular (sql.js CommonJS warning, 302.87 kB initial, 421.48 kB lazy web editor, 136.90 kB lazy database component before shared dependencies). Replayed all 264 reference responses in 124 lessons at 375px. Separate Chromium smoke checked chime scheduling, mute control, wrong then correct, reload and progress showing one star and two attempts. Acoustic quality, long-term cross-tab concurrency, full accessibility and production deployment remain unverified.

## 2026-12-13 · Guided web checks and completion

- Changed curriculum.ts, web-progress.ts, learner-activity.service.ts/spec, learning-feedback.service.ts, lesson reader HTML and lessons/web (editor, check, declaration and tests). Declared the existing Lezer CSS parser directly in package.json and lock. No curriculum rewrites. Web practice has a verified position separate from reading links. Completion follows edits, experiment, diagnosis, repair and explicit project addition. Local progress uses the existing lessonFlow, stages, experimentCodes, answers, completion and resume keys. The editor starts with a full example, without the legacy piece-by-piece introduction or ability unlocking. Structural equivalence is limited, and free experiments check syntax/change rather than runtime correctness.
- npm run test:angular passed 93 tests. npm run typecheck:angular and npm run build:angular passed (sql.js CommonJS warning). Node 24 command node scripts/check-angular-web-lessons.mjs verified 801 edit targets and negative cases across 267 lessons plus experiments and repair references. Corrected repeated source selections including JS 91/95 and CSS 3. Chromium 375px completed HTML 1, CSS 1/3 and JS 1/91, with incorrect attempts, mid-lesson reload, final reload, one completion per lesson, saved projects and next lesson resume. Separate preview/save tests used HTML, CSS and JS.

## 2026-12-13 · Verified database completion

- LearnerActivityService and the database engine declaration/session (TS, template and tests) now gate project credit on every required scene and a matching profile, revision and current stored record. Added review of skipped scenes, duplicate protection and completion restoration. Updated reader text, inventory and handoff. Ability unlocks, full data parity and special tracks remain pending.
- npm run test:angular (95 passed), npm run typecheck:angular and npm run build:angular passed (sql.js CommonJS warning). npm test (1442 passed, one skipped Edge layout suite), npm run test:csharp (809 passed), npm run test:sync (5 passed), npm run build (614 lessons verified, large chunk warning). npm ci --dry-run --offline --ignore-scripts --no-fund --no-audit passed.
- Chromium on isolated local production output, 375px Arabic, answered all 264 scenes and completed 124 database lessons with a counter assertion after every lesson. Checked completion after reload for lessons 1, 8, 124. English 1024px sampled lessons 1, 8, 76 and 124. These tests used synthetic profiles and reference answers, without cloud writes.

## 2026-12-13 · Interactive C# lessons

The lazy C# session supports trace frames, editable input and code, diagnosis, checked progression, hints, stars, weekly feedback, profile drafts and transfer artifacts. Home resolves new special lesson IDs. The optional local .NET runner uses the existing sandbox and on-demand runtime assets. Running .NET alone grants no credit. Full coaching, translation and device parity remain open.

Angular tests 98/98, typecheck and local production build passed. The C# curriculum check verified 585 solutions across 117 lessons, including 16 required input changes. Local Chromium at 375px passed first-lesson completion, reload, .NET execution, cancellation and home resume. No deployment.

## 2026-12-13 · Angular course workspace

The lazy course editor supports per-profile playground and project files, explicit save, step persistence, hints, snippet checks, experiment changes, quiz credit and local ZIP export. Final review requests a comment and an export. The CLI lesson provides manual instructions without awarding build credit. The editors for C# and Angular use textareas. Live WebContainers, semantic experiment checks, complete coaching and visual parity are open.

Node 24 workspace check covered 105 reference snippets and one manual build lesson. Angular 101/101 and C# 809/809 passed. Angular typecheck and production build passed with CommonJS warnings for jszip and sql.js. Local 375px Chromium checked comment rejection, quiz retry, reload, profile switching, mode separation, ZIP contents, manual build and final review with IndexedDB unavailable. No production changes.

## 2026-12-13 · Local tutor settings and weekly selection

- package.json, angular.json and scripts/build-angular-tutor.mjs now bundle the existing Transformers module worker at its expected relative URL for Angular build and serve. The separate worker is 529 kB plus two emitted WASM assets totaling about 55 MB and a 47 kB loader. Model weights remain on demand. Restart dev after worker changes.
- local-tutor.js shares profile selection and subscriber cleanup with core/services/local-tutor.service.ts and its declarations. Settings provides a device recommendation, explicit activation, download progress and disable. Progress sends counts and three workout descriptions to the local worker. The original deterministic recommendation remains visible and stale choices are discarded.
- npm run typecheck:angular, npm run test:angular (104/104 including local-tutor.service.spec.ts), npm run build:angular, npm test (1442 passed, one Edge layout test skipped), npm run build (614 lessons) passed. CommonJS jszip/sql.js and chunk size warnings remain.
- Local production Chromium 375px checked zero download on selection, real worker startup with network denied and weekly fallback. A simulated worker verified progress, cancellation, previous-download marker and selection of the second option. Actual model inference and cache reuse remain unverified. No deployment or cloud data changes.

## 2026-12-13 · Manual encrypted progress sync

- Added progress-sync-data.d.ts and the settings linked-progress service, tests and sync panel. Reuses the legacy payload allowlist, merge, revision retries and encryption. LocalStorage writes are staged with rollback on quota errors. IndexedDB is separate and may already contain merged completion on a subsequent storage failure. Retry sync to reconcile. Existing links do not initiate automatic traffic.
- npm run test:sync 5/5, npm run test:angular 107/107, npm run typecheck:angular and npm run build:angular passed. Local 375px Chromium with two isolated contexts and intercepted API responses verified invalid input, create, join, revision headers, bidirectional merge, hidden code, local-only data and unlink. No live endpoint or database used. Background scheduling remains open.

## 2026-12-13 · Local lesson hint selection

- Added attempt-coach.component and tests. Shared local-tutor.service selection validates one of three bilingual hints. Web editor, database session, Angular and C# session templates and controllers supply the latest failed attempt. An explicit click sends a bounded excerpt to the local worker. The rule-based diagnostic remains available when the model fails.
- npm run test:angular 109/109, npm run typecheck:angular and npm run build:angular passed with existing bundle and CommonJS warnings. Local 375px Chromium with simulated model responses exercised one failed check per track and verified dismissal after web edits. Rechecked two-context encrypted merge with intercepted API. Model weights and live cloud services were not used.

## 2026-12-13 · Native practice catalog and guided invitation

- Angular routes and features/practice now render the catalog and build page. The host loads practice-ui.js only for individual labs. practice-checkpoint.js shares legacy checkpoint interpretation. Level and topic filters follow the lab links and the return link. The guided editor uses existing validation, storage keys and page generator. LearningFeedbackService logs intermediate attempts and reserves the project star for the final interaction.
- npm run test:angular passed 112 tests. npm run typecheck:angular, npm run build:angular and npm run build passed. The Vite build verified all 614 lessons. npm test passed 1442 with one Edge layout test skipped. Existing chunk and CommonJS warnings remain.
- Local production Chromium verified the 19 advanced SQL entries, filtered next and return links, legacy hash entry, wrong attempts, draft reload, all 17 invitation steps, CSS comparison, trusted final click, download and completion after refresh at 375px. English catalog checked all five tracks at 375, 768 and 1280px. Profile changes blocked stale draft writes.
- Individual labs still use the prior engine. Full visual, accessibility and device parity remain open. No remote data or production changes.

## 2026-12-13 · Angular lab sessions

- practice-route-entry, lab.component, lab-model and practice-content declarations now use the shared JS checkers, isolated preview, SQLite worker and .NET runner. The legacy host mounts for individual labs only with ?classic=1. The feedback service records the actual exercise step without a fictitious lesson index and uses the legacy completion key for the star.
- npm run test:angular passed 115 tests, including lab-model.spec.ts for both hint levels and checkpoint restoration across 349 labs and 1057 steps. HTML, CSS, JS and Angular reference snippets were checked. The test uses stored reference answers for SQL and C# and does not execute every case. npm run typecheck:angular and npm run build:angular passed with existing bundle and CommonJS warnings.
- Local production Chromium at 375px completed student-filter, reading-card, ng-typed-title, faq, js-show-message, ticket-receipt and library-stock-lookup. Verified incorrect attempts, draft reload, explicit solution, interaction, final reload and seven distinct completion stars. Additional checks covered cancellation, stale profile protection, filter return, classic fallback and invalid links. Full accessibility, visual and model parity remain pending. No deployment.

## 2026-12-13 — Weekly comparisons and learner profile cards

- Progress groups scored attempts by track, lesson and step inside each rolling seven-day window. Three distinct steps per track in each window are required for comparison. At the 600-event cap comparisons stop. The three most recent unresolved steps link to activities. The 14-day journal includes hints and predictions and can be filtered by track.
- /project and #project support explicit local draft saves, completion, photo conversion to JPEG up to 480px, removal and escaped standalone HTML download. Saves check the active learner and prior stored value. Other saved project modules remain read-only. Activity links do not force a particular failed step.
- Angular tests passed 122/122. Angular type check and production build passed with existing bundle size and CommonJS warnings. Local Chromium with seeded data verified journal filtering, HTML lesson, SQL lab and guided project links, card validation, corrupt image rejection, photo save/reload/removal, escaped download and stale profile/record protection. Both routes had no horizontal overflow at 375, 768 and 1280 CSS pixels in Arabic and English. Full accessibility and visual regression checks remain open. No deployment.

## 2026-12-13 — Angular project tools and export

- Added shared/models/project-tools.ts and extended core/services/learner-activity.service.ts for guarded edits to projectData. Prerequisites follow the topic indices from lessons-data.js and app.js. Completion, stale fields and the active profile are checked before writes. At 60 tasks a new addition requires removal instead of evicting the oldest item. Gallery accepts four compressed JPEGs with captions and alt text.
- Updated features/project/ project.component, project-tools.component and card.ts. Eight tools include local signup, addition, output and color previews. Locked tools link to missing lessons. Static HTML includes the card, saved page section and gallery. Tasks and notes are opt-in. ZIP adds numbered text files from the existing bounded project part view (up to 600 parts and 1200 code characters each). It cannot restore a full workspace. Exported interactive demos, editing lesson snippets from this page and complete accessibility parity remain open.
- Added tests in learner-activity.service.spec.ts and card.spec.ts. A gallery removal test exposed object key order sensitivity, fixed with structural comparison. npm run test:angular passed 128/128. npm run typecheck:angular and npm run build:angular passed with existing chunk and CommonJS warnings.
- Local production Chromium with isolated seeded profiles tested prerequisite navigation, all eight tools, edits and deletion, concurrent note protection, opt-in HTML, downloaded ZIP contents, card regression and progress routes. Checked Arabic and English at 375, 768 and 1280 CSS pixels for horizontal overflow. No deployment or database changes.

## 2026-12-13 — Offline project demos and editable lesson copies

- In features/project, card.ts and offline-tools.ts generate optional standalone demos for unlocked tools in the project HTML and ZIP index. The card-only download remains static. A fresh CSP nonce authorizes only the fixed script. Inputs are local to the open page, with no remote requests or progress writes. Personal notes and tasks remain opt-in.
- project-tools.component.ts/html/css, shared/models/project-tools.ts and core/services/learner-activity.service.ts support one saved revision per HTML, CSS, JavaScript or database lesson artifact. The original stays intact. Saving a new copy requires a free slot in the existing 600-part store and up to 1200 characters. ZIP uses the saved version as non-executable text. Full workspace restoration and running snippets are outside this slice.
- npm run test:angular passed 132/132 including card.spec.ts and learner-activity.service.spec.ts. npm run typecheck:angular and npm run build:angular passed with the existing bundle size and jszip/sql.js CommonJS warnings.
- Local Chromium with isolated test records verified save, reload, ZIP snippet selection and restoration. With networking disabled, Arabic HTML and the English ZIP index ran all five demos without HTTP requests or page errors. Checked private content exclusion/inclusion and horizontal overflow at 375, 768 and 1280 CSS pixels. Full cross-browser and accessibility checks remain open. No production deployment.

## 2026-12-13 — Keyboard navigation and legacy entry points

- Updated app.ts/html/css and styles.css with a skip control, named main navigation, active links, page titles and focus management. The shell waits for lazy list content and cancels pending focus on user input. In learning-paths, catalog-memory.ts and both list components retain search terms while browsing that section in the current app instance. Terms clear on leaving the section or reloading. The reader now has breadcrumbs and a keyboard-scrollable example. Adjusted the active line in web-editor.component.ts for contrast.
- core/services/navigation.ts and the practice host normalize known fragments, including saved #lesson resolution and track fallbacks. Added headings for invalid course, lesson and lab views. Legacy #angular and #csharp open track lists. The route-entry and classic host supply a main landmark on error or classic mode respectively.
- npm run test:angular passed 135/135 including navigation.spec.ts. npm run typecheck:angular and npm run build:angular passed with existing large chunk and CommonJS warnings. No deployment.
- Local production Chromium verified skip, filtered course and lesson return via history and back links, practice filter and focus retention, ten hash entries, nested refresh with local SPA fallback, breadcrumb, page title and PageDown scrolling. The HTML images lesson showed no horizontal document overflow at widths 320, 375, 768, 1024 and 1280 in Arabic and English.
- axe-core 4.14.1 at 375px in Arabic initially flagged example scrolling, CSS editor contrast and missing or misclassified headings. After fixes, zero reported violations with wcag2a, wcag2aa, wcag21a, wcag21aa and best-practice tags across 18 sampled states (home, catalog, HTML list, one lesson per track, SQL list and lab, settings, projects, guided build, progress and three invalid paths). This does not establish full accessibility. Screen readers, dialogs, other browsers and the production host's fallback still need verification.

## 2026-12-13 — Confirmations and unsaved edits

- App shell, ConfirmationService and shared ConfirmationComponent provide a native dialog with a named heading and description, initial Cancel focus, Tab/Shift+Tab cycling and Escape dismissal. Home activity, project tools and sync settings now confirm idea/task/gallery deletion, snippet restoration and local unlink. Existing stale-record checks still apply.
- Project and learning-path routes, ProjectComponent, SavedFieldDirective, project tools, lesson reader and WebEditorComponent check pending edits on navigation. Browser reload warnings depend on beforeunload support. These changes do not autosave. Coverage is limited to the project card, editable project fields and HTML/CSS/JS lesson editors.
- npm run test:angular passed 137/137 including confirmation.service.spec.ts. npm run typecheck:angular and npm run build:angular passed with existing bundle and CommonJS warnings.
- scripts/check-project-dialogs.py uses Python Playwright against a local production build, isolated records and blocked API requests. Run with optional AXE_SCRIPT pointing to axe.min.js. Chromium 158, Firefox 153 and WebKit 26.5 each passed in Arabic and English at 375px. Covered internal Back cancellation, Escape, focus cycle and restoration, task, gallery, idea, snippet, note, device unlink and draft save/reopen on one lesson in each web track. axe reported no violations on the sampled project exit dialog. Tests caught a Shift+Tab issue and a rapid reopen timing problem. The fixture now seeds storage before the app loads to avoid cancelling a WebKit catalog request. Actual assistive technology and physical mobile testing remain open. No deployment.

## 2026-12-13 — Draft merge review

- See ANGULAR_MERGE_REVIEW.md for release sizes, commands and pending gates. No changes to the production entry point, deployment settings, database or DNS.
- CurriculumDataService and its tests now share one validated course between the list and the reader, discard prior tracks and retry after cancellation or errors. Added verify:angular to package.json and scripts/check-angular-artifacts.mjs for mirrored curriculum, translations, .NET integrity, SQLite and bundle reporting.
- Added scripts/angular_preview.py, check-angular-routes.py and check-angular-practice.py and reused the server in check-project-dialogs.py. Local production Chromium with global headers passed 1,228 reader opens and 700 practice entry opens, Arabic and English, and both language dialog suites.
- A clean Node 20.20.2 installation built the original site but initially failed two UI suites due to registerHooks. Shared tests/css-loader.mjs and tests/register-css.mjs now support Node 20 and 24 for the database and practice UI tests. The responsive stress suite accepts CHROMIUM_PATH. With Chromium and the Node 20 experimental WebSocket flag npm test passed 1,446/1,446 on Node 20. Node 24 npm test passed 1,446/1,446 with Chromium. npm run build and npm run verify:angular passed including 139/139 Angular tests.

## 2026-12-13 · Lesson validation and Angular follow-up

Based on main 9cdd6b1. No changes to deployment, production settings, course JSON, learner databases or DNS.

- angular-answer.js, angular-editor.js, learning-shell.js and the Angular session now check lesson structure in addition to required snippets. Browser regression for ng-ts-03 rejects the prefix, empty interface and missing price and restores a saved correct answer. This is structural checking, not a semantic compiler.
- Angular lesson and home components add optional live HTML/CSS preview, mobile shortcuts, local idea experiments, unsaved workspace protection, a cancellable build check and per-attempt feedback. LinkedProgressService and Settings implement optional, profile-specific background sync on non-editor routes. LearningFeedbackService celebrates new stars only.
- public/oaw-runtime.js and Angular settings and lesson components support per-request external hints with a memory-only model configuration. Provider tests use intercepted traffic. No real learner data or model credentials used.
- Node 24 with Chromium, npm test passed 1450/1450. npm run build and npm run verify:angular passed including strict builds, 146 Angular tests, 614 lessons, six English packs, 405 .NET hashes, 801 edits, 585 C# solutions and 105 file lessons. Bundle and CommonJS warnings remain.
- Python Playwright with CHROMIUM_PATH, scripts/check-angular-routes.py and scripts/check-angular-practice.py opened every reader and practice entry in both languages during development. scripts/check-angular-answers.py and scripts/check-angular-interactions.py passed on the final build. These route tests do not solve every exercise.
- A fresh copy of the cinema starter compiled using npm install --ignore-scripts --no-audit --no-fund and npm run build. Browser attempts to boot WebContainer failed twice at stackblitz.com/headless with ERR_EMPTY_RESPONSE. Cancellation and no-credit behavior passed. Verify the full browser build on a connected host. Keep ZIP available. Real model results, cross-device sync and full UI equivalence remain unverified.
- Project dialogs passed Arabic and English in Chromium 158, Firefox 153 and WebKit 26.5. WebKit upgraded script requests on plain HTTP. Repeated the dialog suite using an isolated HTTPS loopback server with a temporary test certificate and the original headers. No hosted configuration changed.

## 2026-12-13 · Editor and linked progress follow-up

- Added deferred CodeMirror to the Angular and C# lessons. Check mobile file switching, undo boundaries, symbol insertion, read-only tracing and persisted drafts with `python scripts/check-angular-editors.py` after `npm run verify:angular`. The simple editor remains available. Run `python scripts/check-angular-answers.py` for incomplete answers, resume and build cancellation.
- Fixed stale home and progress counters after imports. A local test reproduced 5 displayed lessons after 8 had been stored. It now checks 8 before and after reload, then 11 in another tab. A successful sync starts the cooldown even if the remote record is old.
- For isolated encrypted sync testing install Python Playwright with Firefox and run `npm install --prefix /tmp/mf4 miniflare@4.20260730.0`, then `NODE_PATH=/tmp/mf4/node_modules python scripts/check-angular-sync.py`. This uses synthetic browser profiles and ephemeral SQLite-backed Durable Objects. It does not verify deployed storage.
- WebContainer startup now uses credentialless isolation and a 15-second boot limit. The StackBlitz headless endpoint still returned ERR_EMPTY_RESPONSE here. Downloading the actual ZIP from the lesson, unpacking it and running npm install --ignore-scripts --no-audit --no-fund followed by npm run build produced dist/cinema/browser/index.html.

## Local Angular intelligence integration • 2026-12-17
Base 8161e78b218b90fcd879fdba517f6d24e055a1fe. Local review only. Angular's Arabic attempt coach now retrieves concept answers on demand after a failed attempt. Existing checker and profile storage remain authoritative. The 614-entry snapshot is separate from curriculum sources. Refresh it if concepts change. SQL missing-field advice is limited to unambiguous simple projections. No deployed account or database changes.
- npm ci --ignore-scripts --prefer-offline --no-audit --no-fund (the default ONNX native postinstall hit a network proxy timeout)
- npm run build:angular passed with CSS size and CommonJS warnings. npm run test:angular passed 216 tests in 50 files.
- CHROMIUM_PATH=/tmp/chromium python scripts/check-intelligence.py passed SQL practice and Angular lesson flows on local preview at 390px with 4x CPU slowdown and at 1280px. No real handset attached. No external requests or API writes observed in these tests.
- node scripts/prepare-cloudflare-assets.mjs angular verified part round trips, no oversized files remaining. Do not deploy the scratch package. Regenerate from the reviewed Git commit.
- Roll back by reverting the integration patch. No schema changes.

## Adaptive training • 2026-12-17
Arabic dashboard and supported attempt coaching share a local profile-specific experiment across eight skills. The heuristic maps lesson metadata to a skill and counts separate steps over 14 days. Generated numeric transfer questions compare tables and verbal steps. A method is favored only after three samples over two days for each, a 25 percentage point gap and at least 65% success. These are engineering thresholds, not validated learning style predictions. Delayed review becomes available after a day, then a week if passed. New trials stay on this device (learnstep-adaptive-v1 per profile, 28-day read window, 300 entries maximum). No sync schema, grade, star or deployment changes.
Run npm run test:angular, npm run build:angular and python scripts/check-adaptive.py with Playwright Chromium. Browser tests simulate elapsed time with local test records.

## Adaptive curriculum expansion, cloud sync & reliability follow-up • 2026-12-19
- Expanded adaptive skill diagnosis and parameterized drills from 8 to 24 skills across all six tracks (HTML, CSS, JavaScript, Database/SQL, C#, Angular), achieving 614/614 lesson identification while preserving the original 8 topic IDs and first-option order.
- Connected per-profile adaptive history (`learnstep-adaptive-v1:<profile>`) to both Google/D1 account snapshots (`account-cloud-data.js` allowlist + `steplearn:progress-saved` trigger) and encrypted link-code sync (`progress-sync-data.js`, `LinkedProgressService`, `steplearn:progress-imported` live refresh) with 28-day windowing, deterministic `(topic, seed)` deduplication, atomic rollback, and strict profile isolation.
- Scoped local concept retrieval (`intelligence.ts`) to the active attempt's `trackId` by default while honoring explicit English/Arabic language overrides and stripping language selector tokens when concept words are present.
- Integrated PR #33 reliability fixes (SQL `Infinity` overflow rejection across both checkers, async `CacheStorage.match` recovery, nested assistant completion validation, Arabic option-only ranking for `light`/`balanced` local profiles, and test idle-timer cleanup).
- Verified with `npm test` (1541/1541), `npm run verify:angular` (228/228 Angular tests + builds + artifact/migration/legacy audits), and `npx vite build`.
