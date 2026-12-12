# Angular Migration Progress

Last updated: 2026-12-12
Working branch: `feature/angular-migration`

## Current status

**Status: Angular foundation complete; vertical feature migration in progress.** The production-capable application remains Vite/JavaScript. Angular supports a bilingual home/catalog/reading flow, a read-only active-profile progress summary with the existing deterministic weekly assessment/practice-plan logic, an appearance settings route, and practice/build-page routes that temporarily host existing exercise engines. The home now summarizes real curriculum and read-only learner data, but the original resume-learning, curiosity, and daily-challenge interactions are not migrated. The practice/build bridges preserve existing exercise data and checking behavior but are not Angular-native migrations or full parity completion. Learner records remain read-only, and workspace persistence is not yet wired to the Angular UI. No production deployment, D1 mutation, domain change, PR, or Cloudflare configuration change has been performed.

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
- [x] Migrated the existing six-field appearance settings contract, including applying theme, font, size, line spacing, language direction, and sound preference without touching learner progress.
- [x] Added the Angular settings route with the legacy star-based theme/font unlock thresholds and persistence to `learnstep-preferences-v1`.
- [x] Reused the published English curriculum translation packs and original text-key algorithm for course titles, lesson lists, and reading pages. Translation failures remain visible while original curriculum content stays available.
- [x] Extended the read-only learner data adapter to expose profile-specific star and weekly records without changing their keys.
- [x] Added a lazy `/progress` view for recorded lesson/example/correction/minute counters, deduplicated valid stars, and a seven-day local-date activity chart. Empty days show zero; known seeded counters are suppressed and malformed/unavailable records are reported.
- [x] Added a typed Angular bridge to the current weekly coach for its validated event cleanup, evidence-based assessment, and deterministic practice plan. It does not duplicate the recommendation rules, alter learner records, or expose the coach's local-only fingerprint.
- [x] Added lazy Angular practice routes and a compatibility host for the existing bilingual exercise list and guided practice engine. Legacy `#practice/...` links are translated to Angular paths, and an Angular-specific SQLite worker/WASM asset path keeps SQL exercises functional without changing the existing Vite worker default; this remains a transitional bridge, not Angular-native feature parity.
- [x] Connected `/build-page` and legacy `#build-page` links to the existing guided web-project engine through the same compatibility host. The engine is loaded only when requested, keeps its existing guided-build storage key and checking logic, and can navigate back to web practice.
- [x] Added a lazy `/home` dashboard backed by the actual six-track catalog and the existing read-only learner progress service. The root route and Angular brand now open it; it shows explicit loading/error states and adds no writes or sample curriculum.

## Verification baseline

Historical results on the branch before this documentation change:

- `npm run build`: passed; course data validation covered 614 lessons.
- `npm audit`: zero reported vulnerabilities after the dependency update.
- Targeted test subset: 21/21 passed in the prior checkpoint.
- Historical baseline run on `main` before the dependency update: 1,385/1,402 passed and 17 failed. These were test-harness portability/fixture issues; see the current verification results below.
- The dependency update increased two generated WASM files to approximately 26.8 MB and 28.35 MB. Re-measure after Angular build splitting and before any deployment.

Current results after the Angular preview changes:

- `npm run angular:catalog`: passed; all six source tracks were validated and catalog metadata generated.
- `npm run test:angular`: passed, 28/28 tests across curriculum parsing/localization, learner storage, workspace persistence, appearance settings, weekly coach parity, progress summary, and the home page's actual-data/error states.
- `npm run typecheck:angular`: passed with strict templates and lazy feature chunks.
- `npm run build:angular`: passed; latest initial production bundle 287.65 kB raw / 76.33 kB estimated transfer. Home is a separate lazy 11.58 kB chunk (3.21 kB estimated transfer); progress is 12.58 kB / 3.21 kB, practice is 428.58 kB / 115.71 kB, guided web builder 9.97 kB / 3.75 kB, a shared chunk 108.56 kB / 34.71 kB, and the SQLite worker 59.20 kB / 18.38 kB. The 688,280-byte SQLite WASM is copied to `assets/sql-wasm-browser.wasm`. Angular reports the existing `sql.js` CommonJS optimization warning; there is no build error. Translation packs are copied as static assets and loaded for selected tracks. Output is `build/angular-app`.
- `npm run build`: passed; Vite production output and curriculum publication completed, verifying all 614 lessons in six tracks. The legacy build still warns about a 788.35 kB chunk and includes two large optional model WASM assets (26,861.78 kB and 28,352.89 kB).
- `npm audit`: zero reported vulnerabilities after updating Vitest to 5.1.2.
- Browser smoke check: all six tracks displayed the expected lesson counts; the HTML track listed 54 lessons and its first lesson opened from the real JSON. An invalid URL produced an explicit 404 page. At the measured 312 CSS-pixel viewport, document width also remained 312 pixels (no horizontal overflow). This verifies the Angular preview only, not the legacy application.
- Browser settings/localization check on an isolated local origin: persisted preferences loaded as English/LTR, Ocean theme, system font, and large text; the HTML catalog title, first lesson, and lesson content rendered from existing English packs. Reset restored Arabic/RTL and the classic theme. At 300 CSS pixels, document width remained 300 pixels. Test-origin preference data was cleared afterward.
- Browser progress check on an isolated local origin: temporary profile records rendered the expected counters and activity. Synthetic attempts exercised the existing weekly coach in Arabic and English, including repeated-error analysis and a deterministic five-minute plan; the 320-pixel viewport had no horizontal overflow in either direction. Temporary records and preferences were restored afterward.
- `npm test`: passed, 1,445/1,445 tests. The formerly failing layout tests now normalize Windows CRLF before extracting JavaScript and unhide the lesson region before measuring responsive controls; production application behavior was not changed by this test-harness fix.
- `npm run test:csharp`: passed, 809/809 focused curriculum, runner, and coaching tests.
- Home browser checks: production configuration loaded six real courses totaling 614 lessons and the active-profile summary; selecting English rendered the published English titles and LTR layout. At a 320 CSS-pixel viewport, document and viewport widths both measured 305 pixels. A before/after comparison confirmed the home view did not write localStorage, and temporary language preferences were restored. Legacy `/#build-page` and `/#practice/web` links continued to resolve after changing the root route.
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
- [ ] Full growth dashboard, progress synchronization, skill-growth analytics, optional local-AI coaching, and expanded weakness-remediation parity. The deterministic weekly summary and evidence-based practice plan now reuse the existing coach logic through a typed Angular adapter.
- [ ] Wire workspace storage to a UI feature after browser-level IndexedDB restore/save checks.
- [ ] Complete the legacy home resume/daily-challenge integrations and Angular-native practice/guided-project implementations, including all tracks, labs, runners, history, and navigation; the current practice routes still use legacy engines.
- [ ] Parity for interactive learning, progress, practice, projects, complete settings (including sound/AI/sync), editors, AI, and offline behavior.
- [ ] Automated end-to-end, accessibility, and visual-regression suites for Angular features.

Cloudflare DNS/edge presence alone does not prove that Pages or Workers serve the site. The Cloudflare account inspection did not identify a matching Pages project or Worker. Do not infer the deployed commit from the backup tag.

## Files changed in the documentation checkpoint

- Earlier documentation checkpoint: `README.md`, `AGENTS.md`, `docs/CURRENT_ARCHITECTURE.md`, `docs/FEATURE_INVENTORY.md`, `docs/MIGRATION_PLAN.md`, `docs/MIGRATION_PROGRESS.md`, `docs/ROLLBACK.md`.
- Current implementation slices: `angular.json`, `practice-runners.js`, `practice-ui.js`, `src/app/app.html`, `src/app/app.routes.ts`, `src/app/app.ts`, `src/app/features/home/`, `src/app/features/practice/`, `src/app/features/progress/progress-page.component.ts`, `src/app/shared/utils/learner-progress-error.ts`, `tests/practice.test.mjs`.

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
2. Extend data access to the existing Angular workspace IndexedDB contract and progress-sync read path; keep all writes isolated until compatibility tests exist.
3. Migrate the original home resume state, daily challenge, and curiosity queue using their real profile-scoped records.
4. Replace the practice/build compatibility host incrementally with Angular-native data, editor, runner, hint, and progress components; verify each track before marking parity complete.
5. Add and verify remaining interactive features in small vertical slices before marking any inventory item complete.
6. Keep all external publication and production changes behind an explicit approval gate.
