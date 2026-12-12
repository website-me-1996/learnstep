# Angular Migration Plan

## Objectives and invariants

Move the Learn Step application to Angular incrementally while preserving its current behavior, visual identity, course data, learner records, code isolation, and public services. The migration is not complete because an Angular curriculum or editor exists; the current site shell and application runtime are still Vite/JavaScript.

Non-negotiable invariants:

1. Work only on `feature/angular-migration`; keep the pre-migration branch and tag intact.
2. Keep the current Vite application runnable until each replacement slice has passed its parity checks.
3. Keep all lesson IDs and source data. Preserve both root and `public/` JSON copies while current build scripts depend on them.
4. Do not change production hosting, domain/DNS, Cloudflare Worker, D1, or secrets. Do not deploy without tests and explicit owner approval.
5. Preserve every local-storage and IndexedDB contract. Any storage change requires a tested migration, backup, and recovery path.
6. Treat content entered into editors, saved progress, model keys, and learner identity as private. External requests must remain explicit and consent-gated.

## Phases and exit criteria

### Phase 0 — Safety and evidence baseline

- [x] Clone the repository separately; retain the original non-Git directory.
- [x] Verify GitHub access and preserve backup branch/tag at `967336032c8a1c77ce088db600d72ce616a04cf8`.
- [x] Create and publish `feature/angular-migration`; carry forward the reviewed dependency fix.
- [x] Archive local-only edits and a read-only D1 export outside the repository.
- [x] Record that the backup commit is not proven to be the live deployment commit.
- [x] Record the current Vite architecture, features, deployment evidence, and test baseline.

Exit: a reproducible repository snapshot and explicit statement of unknown production facts.

### Phase 1 — Angular foundation (complete)

- [x] Confirm a supported Angular release and its Node/TypeScript requirements; Angular CLI 22 requires a newer Node runtime than the current Node 20 deployment configuration.
- [x] Create a strict, standalone Angular preview under `src/` with an Angular CLI configuration and separate build command.
- [x] Keep `npm run build`, Vite preview, `netlify.toml`, `wrangler.json`, and current production files unchanged.
- [x] Add typed, lazy-loaded routes for the curriculum catalog, track lesson lists, read-only lesson pages, and not-found feedback.
- [x] Add independent Angular build, strict type-check, and unit-test commands; do not report old-app test results as Angular coverage.
- [x] Re-run Angular catalog generation, production build, strict type-check, unit tests, and the legacy Vite build after the responsive and not-found route changes.

Exit: all Angular checks and the existing Vite build pass without changing the existing deployable app. The separate Angular preview does not yet replace any interactive legacy feature.

### Phase 2 — Shared contracts and data access (in progress)

- [x] Define typed models for curriculum documents and course lessons from the actual JSON schema.
- [ ] Complete typed learner state/growth/profile models from the existing runtime. Read-only projections now cover progress counters, resume completion, and profile-card fields while preserving raw records; the generic localStorage reader still returns unvalidated records as `unknown`.
- [x] Add read-only typed projections for the existing daily challenge, curiosity idea queue, tinker snapshots, project parts, and local project data, preserving raw growth fields and legacy limits without writing or connecting UI.
- [x] Add a read-only typed adapter for the existing C# progress key and version-1 local record, preserving the original payload and curriculum-revision rules without writing or connecting UI.
- [x] Add curriculum JSON access and a read-only adapter for legacy profile registry and profile-scoped localStorage keys.
- [x] Add a persistence adapter for the existing Angular workspace IndexedDB and localStorage fallback contracts without changing their names or record contents.
- [x] Model the verified Angular workspace v1 envelope fields (`progress`, `workspaces`, file maps, and learner ID) while preserving unknown extension fields; keep raw IndexedDB reads as `unknown` until validated.
- [x] Add a typed Angular facade for `/api/progress/v1` that reuses the existing encrypted client and revision behavior without changing either contract. The facade is not wired to UI.
- [x] Use isolated in-memory storage fixtures for adapter tests; they never access a real learner profile or remote production database.
- [x] Test workspace fallback precedence, profile-specific keys, fallback retention on IndexedDB failures, malformed JSON, and unavailable storage using isolated in-memory test doubles.
- [x] Verify the actual IndexedDB adapter in a real browser on an isolated origin: initial v1 open/store creation, `learnerId` key path, full-record save/read, restore through a second adapter, profile isolation, IndexedDB precedence, and fallback cleanup after a successful write.
- [ ] Verify quota-limited browser storage and full legacy learner read/write compatibility before connecting persistence to an Angular feature.

Exit: all old records and 614 lessons load correctly, profile-isolated writes remain compatible, and unavailable/quota-limited storage is surfaced without data loss. The new workspace adapter is not yet wired to the Angular UI.

### Phase 3 — Vertical feature migration

Migrate one real feature slice at a time, keeping route parity and source behavior. Start with low-risk read-only catalog/home data, then progress/settings and lesson workflows. Keep editor/runtime slices separate because they have distinct security and storage boundaries.

Completed sub-slices:

- [x] Migrate and visually apply the six-field appearance preference contract, including active-profile star-gated theme/font choices and existing English curriculum translations.
- [x] Add a read-only progress summary from the active profile's existing counters, star ledger, and weekly attempts, filtering known seeded counters.
- [ ] Migrate sound playback, AI/model settings, and progress-sync controls separately; the current settings route only retains the existing sound preference.

For each slice:

- [ ] Record its existing selectors, user-visible behavior, storage keys, and entry routes.
- [ ] Implement a typed Angular feature with a focused unit/integration test.
- [ ] Compare interaction and responsive behavior against the legacy application.
- [ ] Confirm persistence and existing drafts/progress survive reloads and profile changes.
- [ ] Update `FEATURE_INVENTORY.md` and this file only after verification.

Do not delete or disable the legacy equivalent until every dependent behavior and route passes parity checks.

### Phase 4 — Editors, execution, and AI integrations

- [ ] Migrate CodeMirror and preview integration while retaining sandbox attributes and the existing execution boundaries.
- [ ] Migrate SQL worker and .NET iframe runners with timeout, cancellation, cleanup, and failure tests.
- [ ] Migrate WebContainers/manual fallback without breaking COEP/COOP or project ZIP export.
- [ ] Migrate deterministic coaching, local-model worker/cache, and Open Agentic Web integration separately.
- [ ] Verify no unintended credential, learner-progress, or submitted-code exposure.

Exit: all runtime and network-specific tests pass and execution remains isolated from the application.

### Phase 5 — Parity, performance, and deployment readiness

- [ ] Run the complete test suite and classify the 17 failures from the recorded baseline as fixed, unchanged, or newly introduced.
- [ ] Run production builds, strict checks, accessibility, E2E, responsive/visual comparisons, and course data integrity checks.
- [ ] Compare bundle sizes, route-level chunks, load performance, and model/WASM downloads against measured baseline conditions.
- [ ] Identify and verify the actual production host and establish a separate preview/staging target without touching production.
- [ ] Validate SPA route fallback and API paths in that preview; verify environment variables and service bindings without exposing values.

Exit: all migration inventory items are verified or explicitly listed as blockers, and a staging deployment is approved.

### Phase 6 — Owner review and release

- [ ] Prepare a PR with tests, feature parity, performance comparison, known issues, preview URL, backup reference, and rollback steps.
- [ ] Wait for explicit owner approval after the PR and preview have been reviewed.
- [ ] Deploy only after the approval gate and preserve the existing production rollback target.
- [ ] Smoke-test critical routes, lesson loading, progress persistence, practice runners, local model fallback, language/theme switching, and API routes.

Production deployment, domain changes, database changes, and production configuration updates are out of scope until the owner explicitly approves them.

## Required release evidence

The release record must include the exact tested commit, commands and outcomes, curriculum counts, storage compatibility results, responsive/visual comparison, accessibility/performance results, actual preview URL, verified live-host/deployment identifiers, unresolved risks, backup commit, and a tested rollback procedure. Build success alone is not sufficient.
