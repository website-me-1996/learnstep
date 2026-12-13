# Agent Guide

## Source of truth and current state

- Read `docs/CURRENT_ARCHITECTURE.md`, `docs/FEATURE_INVENTORY.md`, `docs/MIGRATION_PLAN.md`, `docs/MIGRATION_PROGRESS.md`, `docs/ANGULAR_MIGRATION_HANDOFF.md`, and `docs/ROLLBACK.md` before migration work. The handoff file gives the ordered execution checklist and merge gate.
- The production-capable application is still Vite + JavaScript/HTML/CSS. The independent Angular 22 preview is under `src/`; it provides curriculum browsing/reading and a settings route for existing appearance preferences. It does not replace the interactive learning shell.
- Do migration work only on `feature/angular-migration`. Keep the original application runnable until verified Angular feature slices replace it.

## Target architecture

Continue the Angular preview under `src/` using standalone components and strict TypeScript:

- `src/app/core/`: cross-feature services, runtime configuration, error handling, and network integrations.
- `src/app/shared/`: reusable components, typed models, and pure utilities.
- `src/app/features/<feature>/`: lazy-loaded routes, components, services, and focused tests for each user-facing feature.
- `src/environments/`: non-secret environment configuration. Never commit credentials or production values.
- `src/styles/`: shared tokens and global styles, preserving current themes, typography, and RTL/LTR behavior.

The preview uses lazy routes for `learning-paths`, track lesson lists, lesson reading, and explicit not-found feedback. Keep new features lazy-loaded and do not imply that legacy interactions are migrated. Do not introduce a second pattern for the same concern.

## Data and curriculum rules

- Preserve all six curriculum tracks, every lesson ID, order, revision, and current lesson content.
- Root and `public/` copies of `*-lessons.json` must stay identical while the current build expects both. `npm run build` and `npm run courses:export` validate this source relationship.
- Keep existing localStorage keys, profile separation, IndexedDB database/store names, and the `/api/progress/v1` contract compatible. Read `docs/CURRENT_ARCHITECTURE.md` for current key families.
- `LearnerStorageService` reads the legacy profile registry and profile-scoped state, growth, profile-card, star, and weekly records only. `LearnerProgressService` interprets a bounded subset for a read-only summary; it must not write or migrate learner records.
- `AppearancePreferencesService` reads and writes only the existing `learnstep-preferences-v1` key, preserves its six-field contract, and applies appearance state to the Angular document. Do not write learner progress through this service.
- `AngularWorkspaceStorageService` preserves the Angular editor's IndexedDB database/store/version and localStorage fallback key. Its writes are not yet wired to Angular UI; keep that separation until workspace restoration and save behavior have parity tests.
- English curriculum strings must use the existing `public/i18n/en/<track>.json` packs and the legacy `lessonLocaleKey` algorithm. The catalog generator validates required translated metadata; never invent replacement translations.
- Do not replace real data with fixtures or placeholders in application code. Tests must use isolated fixtures and must not mutate user data or remote production databases.
- Never change the D1 or Durable Object schema without a reviewed migration, backup, verification, and recovery plan.

## Feature, code execution, and security rules

- Migrate one real feature at a time. Update the inventory only after behavior and data parity tests pass.
- Keep user code isolated in its existing sandbox/worker/iframe boundaries. Do not weaken iframe sandbox attributes, timeouts, cancellation, content security, COEP/COOP, or external-contact consent.
- Do not send learner code, progress, profile data, or model keys to external services unless the existing explicit user flow requires it and the data contract is preserved.
- Treat user-generated content as untrusted. Do not render it as unsanitized HTML.
- Surface runtime and build failures; do not add broad catches, silent success defaults, or placeholder fallbacks.

## Tests and build

- `npm ci` installs the current Vite dependencies.
- `npm run build` is the existing production build and curriculum integrity check. Do not repoint it to Angular until the migration is approved and parity is demonstrated.
- Angular CLI 22 preview commands (`dev:angular`, `build:angular`, `test:angular`, `typecheck:angular`) require Node `^22.22.3 || ^24.15.0 || >=26.0.0`; the existing `.nvmrc` and Netlify Node 20 configuration remain unchanged for Vite.
- `npm test` runs the existing Node suite. The latest baseline on `feature/angular-migration` passes 1,445/1,445; an older 1,402-test run with 17 failures is historical only. Compare new results with `docs/MIGRATION_PROGRESS.md` and classify failures rather than hiding them.
- `npm run courses:export` writes `build/courses.sql`; it does not upload it. Do not run remote D1 writes during tests.
- Add independent Angular strict type-check, unit, integration, and build commands. Do not claim test coverage that was not run.

## Deployment and rollback

- Never deploy to production, change domain/DNS, alter shared Cloudflare/Netlify/Vercel configuration, or mutate remote databases without explicit owner approval.
- Identify and verify the active host and deployment before creating a preview. Do not assume the backup tag is the live commit.
- Keep the backup branch/tag and local archives intact. Do not force-push or rewrite history.
- Follow `docs/ROLLBACK.md` for recovery. Update migration progress with exact commands, outcomes, changed files, and unresolved issues after each completed phase.
