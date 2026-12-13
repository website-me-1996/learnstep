# Current Architecture Baseline

This document records the legacy application and the current independent Angular preview on `feature/angular-migration`. It is an evidence-based baseline, not a claim that the live deployment has been identified or that the migration is complete.

## Repository and runtime

- The production-capable application remains a Vite 7 single-page web application written in JavaScript, HTML, and CSS. An independent Angular 22 application and Angular CLI configuration now live under `src/`; they do not replace the Vite shell or production build.
- `index.html` is the current document shell. It loads classic scripts (`lessons-data.js`, `angular-course-data.js`, `learner-profiles.js`, `content-protection.js`, `smart-code-coach.js`, and `app.js`) and ES modules for the learning shell, editor, coaching, settings, guided web projects, practice, database lessons, and studio enhancements.
- `vite.config.js` emits selected classic scripts as versioned assets and configures cross-origin isolation headers needed by browser tooling.
- `learning-shell.js` implements hash-based navigation and view switching. The nine primary sections are `home`, `progress`, `settings`, `lesson`, `practice`, `practice-lab`, `build-page`, `project`, and `courses`. Special `#angular` and `#csharp` paths open their course modules in the lesson view.
- The main application logic remains distributed across legacy scripts, including a large `app.js`; feature-specific ES modules coexist with it. The current structure is not yet the proposed Angular `core/shared/features` architecture.
- The Angular preview has standalone, strict TypeScript components, lazy routes for curriculum browsing, lesson reading, appearance settings, and explicit not-found feedback. Curriculum content is read-only; the appearance page preserves the current settings key but does not migrate progress, practice, hints, editors, or AI.
- Angular uses the checked-in English track packs and the same lesson-text hash as the legacy localization code. The build-time catalog includes validated English course titles and descriptions; selected track packs load lazily for lesson pages.
- The Angular progress route reads the active profile's existing counters, star ledger, and weekly-attempt log, including a seven-day local-date activity chart. A typed adapter reuses the existing deterministic weekly assessment and practice-plan logic without writing learner data; the growth dashboard, synchronization, and local AI assessment remain unmigrated.

## Curriculum and course data

Six curriculum tracks are represented by JSON files in both the repository root and `public/`:

| Track | Lessons |
| --- | ---: |
| HTML | 54 |
| CSS | 94 |
| JavaScript | 119 |
| Database | 124 |
| Angular | 106 |
| C# | 117 |
| **Total** | **614** |

`scripts/course-database.mjs` verifies that the root and `public/` copies are structurally identical, creates and reopens a local SQLite database, and checks that lesson records round-trip without changes. `npm run build` validates and publishes the curriculum assets; `npm run courses:export` writes `build/courses.sql`. The export command prepares SQL and does not itself execute a remote D1 migration.

The Cloudflare account was inspected read-only. The remote D1 database `learnstep-courses-v1` contains the six expected track counts. Its SQL backup and the pre-migration deployment-settings archive are kept outside the repository. Do not commit either backup or use it to overwrite the remote database.

## Features and execution boundaries

- HTML, CSS, JavaScript, SQL, Angular/TypeScript, and C# lessons use the existing course and practice modules. Progression and answer checking are implemented in application code, not replaced by Angular lesson placeholders.
- The web editors use CodeMirror. HTML/CSS/JavaScript previews are sandboxed iframes; guided web preview uses an iframe; SQLite practice runs in a worker; .NET execution is hosted in a sandboxed iframe; and the Angular editor can use StackBlitz WebContainers with a manual fallback.
- `smart-code-coach.js`, `learning-agents.js`, and `learning-agent-ui.js` provide rule-based assessment, progressive hints, study guidance, and learning evidence. An optional on-device Transformers model runs in `local-tutor-worker.js`.
- The Open Agentic Web runtime in `public/oaw-runtime.js` supports a user-configured OpenAI-compatible model endpoint and published peer networks. It requests consent for external contacts and uses bounded requests. This is separate from the on-device model.
- Arabic/English UI, RTL/LTR direction, themes, fonts, text sizing, spacing, sound, learner profiles, rewards, and responsive layouts are part of the current UI.

## Persistence and APIs

- Learner profile registry and active profile: `khotwa-learners-v1` and `khotwa-active-learner-v1`.
- The default learner retains legacy state keys (`khotwa-v1`, `khotwa-growth-v1`, and `khotwa-profile-card-v1`). Additional profiles use `khotwa-learner:<id>:{state|growth|profile}`. Existing keys are compatibility-critical.
- Site appearance and language preferences use `learnstep-preferences-v1`. Learning-agent evidence, stars, weekly assessments, C# progress, local tutor settings, and other features have additional versioned local-storage keys.
- Angular workspace files and progress use IndexedDB database `khotwa-angular-workspaces-v1`, object store `profiles`, with a local-storage fallback prefix `khotwa-angular-workspace-v1:`.
- Progress linking uses `/api/progress/v1`. The client encrypts progress with AES-GCM; `sync-worker.js` stores the sealed envelope and revision in a Cloudflare Durable Object. The current `wrangler.json` defines that Durable Object and static assets; it does not define a D1 binding.
- No migration may rename, clear, or reinterpret these records without a tested, reversible compatibility path.
- The Angular preview has a read-only `LearnerStorageService` for the legacy learner registry, active profile, and profile-scoped `state`/`growth`/`profile` JSON keys. `learner-records.ts` provides read-only projections for progress counters, resume completion, and profile-card fields while retaining raw/unknown fields. The generic reader still returns `unknown`; full state/growth/profile contracts and writes are not migrated.
- `LearnerCsharpProgressService` reads the existing `steplearn-csharp-v1:${profileId}` key through `LearnerStorageService` and parses the version-1 local lesson records against provided curriculum references, including revision-dependent verification and private drafts. It preserves the raw payload and does not write or connect to a feature UI; the separate encrypted sync payload intentionally omits private drafts.
- `LearnerGrowthService` provides a read-only typed projection of the legacy daily challenge, curiosity idea queue, tinker snapshots, project parts, and local project data from the profile-scoped growth record. It applies the old runtime's field limits, retains the raw record, and does not implement interactions or write data; remaining growth fields are still untyped.
- The home route's standalone `SavedProjectDataComponent` renders the active profile's project parts, tasks, note, page section, and validated local gallery from that projection. It is intentionally read-only and reports storage errors; no project writes or editor actions are connected.
- `ProgressSyncService` exposes typed sync payloads and a locally created session over the existing `/api/progress/v1` client. It does not duplicate encryption, store link codes, or make network requests until the returned session's `sync` method is explicitly called; no Angular UI is connected to it.
- `AppearancePreferencesService` preserves and updates the six existing settings fields at `learnstep-preferences-v1`, including theme/font unlock thresholds from the active learner's existing star ledger. It does not modify learner progress or other records.
- `LearnerProgressService` reads only the existing profile-scoped state, star, and weekly keys, validates the supported fields, and returns displayable errors for malformed core progress. It does not change legacy storage.
- `AngularWorkspaceStorageService` now implements the existing Angular editor persistence contract: IndexedDB `khotwa-angular-workspaces-v1` version 1 / object store `profiles` keyed by `learnerId`, with fallback key prefix `khotwa-angular-workspace-v1:`. The `AngularWorkspaceRecord` model describes verified v1 progress/workspace fields but allows unknown extension fields; database reads remain `unknown` until runtime validation. The adapter preserves the full stored record and only removes a fallback after an IndexedDB write succeeds. A real-browser check on a temporary isolated origin verified open/create, save/read, restore, profile isolation, and fallback precedence/cleanup; the test database was deleted. Unit tests simulate simultaneous IndexedDB failure and localStorage `QuotaExceededError`; actual browser quota exhaustion and legacy learner-state writes remain unverified. The adapter is not connected to an Angular feature UI.

## Build, hosting, and deployment evidence

- `package.json` keeps Vite as the current `dev`, `build`, and `preview` toolchain. `npm run deploy` invokes `wrangler deploy`; it is not an approved migration deployment command.
- `npm run build:angular` writes to `build/angular-app`; `npm run build` still writes to `dist` and runs the existing curriculum database checks. The Angular catalog generator validates mirrored source JSON and writes only build metadata under `build/`.
- `netlify.toml` contains a Node 20 build, SPA fallback, security headers, and publish directory `dist`. Vercel configuration is also present. These files show repository configuration only; they do not prove which provider currently serves production.
- `wrangler.json` names a Worker `1`, serves `dist`, and binds the learner-progress Durable Object. The inspected Cloudflare account did not show a matching Pages project or this Worker. The custom domain resolves through Cloudflare, but that alone does not identify the origin host.
- No GitHub deployment workflow was found. The live deployment commit and authoritative production provider could not be verified with the available account access.
- Do not alter the production build configuration, Worker, DNS, domain, D1 database, secrets, or hosting project as part of the migration baseline.

## Git safety state

- The stable backup branch `backup/pre-angular-migration` and tag `pre-angular-migration-v1` both point to `967336032c8a1c77ce088db600d72ce616a04cf8`.
- That commit is a preserved pre-migration repository snapshot, **not independently verified as the commit currently deployed to production**.
- `feature/angular-migration` was created from `main` and contains the dependency-security update at `8df0e36fde5cc88b0abfb4b2ca6fd9797416df39`. Keep migration work on this branch.
- The original non-Git working directory remains untouched. Its three local differences were separately archived outside this clone and were not merged wholesale.

## Known baseline risks

- The initial full Node baseline run had 17 failures among 1,402 tests. They were reproduced as Windows CRLF-sensitive test markers and a touch-target browser check measuring controls inside the hidden lesson section. The test harness now normalizes line endings and reveals that section for its measurement; the current full suite passes.
- The dependency security update passed `npm audit` with zero reported vulnerabilities and the production Vite build. It increased generated WASM assets to roughly 26.8 MB and 28.35 MB; measure and optimize before any deployment decision.
- Angular CLI 22 requires a newer Node version than the current Netlify configuration's Node 20. Use a separate preview configuration and verify the actual provider before changing build settings.
- The current production host, live deployment identifier, and remote preview mechanism remain unverified.
