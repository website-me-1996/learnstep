# Feature Inventory and Migration Parity Checklist

The checkboxes below track migration and parity work, not whether a feature exists today. A box may be marked complete only after the Angular implementation and a focused regression test demonstrate the behavior. Preserve the legacy implementation until its replacement passes the relevant checks.

## Angular slices implemented (not yet a parity migration)

- The independent Angular app provides a course catalog, per-track lesson lists, and focused lesson pages using the existing curriculum JSON and checked-in English translation packs.
- Its generated catalog is build metadata only; lesson content remains in the tracked curriculum files. The generator verifies root and `public/` copies and requires English catalog title/description translations.
- The lazy `/home` landing page displays all six current tracks, their real lesson counts, and a read-only summary from the active learner profile. It resolves saved lesson indexes against real `legacyId` values for HTML/CSS/JavaScript/database and advances to the next listed lesson when complete. Legacy special records without stable IDs open track lists. New records resume by validated lesson ID. `SavedProjectDataComponent` displays actual profile-scoped project parts, todos, notes, page sections, and validated gallery images without writing. Web lessons have manual previews and draft saves, and database exercises have local scene state. Web lessons have explicit project completion. Database completion requires every visual scene to be verified.
- An Angular settings route now applies and persists the existing appearance preferences (language, themes, font, size, spacing, sound toggle) under `learnstep-preferences-v1`. Theme/font star locks use the active learner's existing star ledger. The sound toggle controls the Settings sample, new daily completions and correct visual database answers.
- An Angular progress route presents read-only per-profile counters, valid earned stars, a seven-day attempt chart, and an assessment/practice plan from the existing deterministic weekly coach through a typed adapter. An optional local model can choose a five-minute workout. The retained journal now drives per-track first-pass comparisons, corrections and links to revisit activities. Broader remediation remains pending.
- Angular renders the exercise catalog, track filters and the 17-step guided invitation. Individual labs default to Angular. The classic view remains available through ?classic=1. The guided workspace uses the existing checker and isolated preview. Full lab and project parity remains open.
- The generic learner reader remains read-only. Home activity writes are limited to the scope below. The Angular course now uses the IndexedDB adapter and its storage fallback. Full practice hints, editor parity and lesson coaching across every activity still need review.

## Routes and views
- [x] Catalog and per-track filters, stable lesson order, focused step reading, all-steps option and reloadable step links (no completion credit).

- [x] Home daily submission and project refresh, CSS color and JS task variants, and pending idea add/tried/remove for default or resolved standard topics. Tested separately from lesson completion. HTML, CSS and JavaScript ideas open in sandboxed previews with explicit local save.

- [ ] Full legacy home dashboard and resume-learning entry points (`#home`); `/home` has a tested read-only resume bridge for four tracks, validated new lesson links and legacy track fallbacks for Angular/C#, and a read-only view of actual saved project data. Older special-track records without IDs and integration of ideas from other tracks still need review.
- [x] Read-only learner counter, star, and recent-attempt summary from the active profile (`/progress`).
- [x] Deterministic weekly assessment and evidence-based practice plan from the active learner's recorded journal (`/progress`).
- [x] Filter the retained journal by track, compare two seven-day windows and revisit recently failed activities.
- [x] Edit, preview, save and download the active learner’s profile card at /project, including optional local photos.
- [ ] Full learner dashboard, skill-growth analytics, optional local-AI coaching, and broader weakness-remediation suggestions (`#progress`).
- [x] Appearance preference controls and persistence (`#settings`, six existing fields only).
- [ ] Remaining settings include full reward coverage and cross-tab sync verification (`#settings`).
- [ ] Course catalog, search/filter, roadmap, and lesson selection (`#courses`).
- [ ] Lesson reader, step navigation, saved drafts, and track-specific course modules (`#lesson`, `#angular`, `#csharp`).
- [x] Native exercise catalog with 350 entries, topic and level filters, profile checkpoints and filtered lab navigation.
- [x] Native guided invitation workspace with validated checkpoints, CSS comparison, sandboxed interaction, final star and HTML download.
- [ ] Practice entry, guided exercises, and focused practice lab routes (`#practice`, `#practice/...`).
- [x] Eight lesson-gated tools at /project, including profile-scoped page, gallery, task and note writes, plus HTML and ZIP downloads with private tasks and notes opt-in.
- [x] Offline calculator, message, signup, task and note demos in exported projects, gated by completed lessons. Interactions are temporary.
- [x] Edit and restore saved HTML, CSS, JavaScript and database lesson snippets separately from lesson progress. ZIP includes the saved revision as text.
- [ ] Guided build-page/project workspace and saved project artifacts (`#build-page`, `#project`).
- [x] Section hash aliases, saved lesson fragment resolution, active header links, skip control, lesson breadcrumbs, in-memory catalog searches and keyboard return to matching course, lesson and lab links.
- [ ] Hash deep links, browser history, refresh on nested paths, focus management, breadcrumbs, and active navigation parity.

## Curriculum and learning behavior
- [x] Guided web edits, experiment, diagnosis, repair and explicit project completion on all three web tracks with profile-scoped resume, stars and weekly evidence. Reading positions cannot grant credit.

- [x] Database visual scene attempts, predictions and requested hints use the legacy local weekly journal. Correct scene answers award deduplicated stars and use the sound setting. Other courses and full achievement parity remain open.

- [x] Verify built curriculum files and all six English packs against tracked inputs. Open every lesson and practice entry in Chromium in both languages.
- [ ] Preserve all 614 current lessons, all six track counts, lesson IDs, order, metadata, revisions, and Arabic/English content.
- [x] Preserve the mirrored root and `public/` lesson JSON files and their build-time equality check.
- [ ] Preserve lesson state, examples, progress, exercises, projects, and correct equivalent answers for every track.
- [ ] Preserve gradual hints tied to the learner's actual failed attempt, including error category, relevant line, and hint progression.
- [ ] Preserve quiz predictions, answer evaluation, progression locks, completion state, and resume position.
- [ ] Preserve learning-agent placement, exercise selection, evaluation, and next-step guidance.
- [ ] Preserve full weekly assessment journal UI, bounded-history management, growth trends, optional local-AI analysis, and weakness-remediation parity.
- [ ] Preserve rewards, stars, celebration effects, sound preference, and all current achievement/unlock behavior.

## Editors, execution, and projects

- [x] CodeMirror in HTML/CSS/JS with explicit local save, restored drafts and sandboxed manual preview, plus curriculum hints in focused step mode. Mobile shortcuts and opt-in live HTML/CSS previews are available. Full fixture coverage and semantic equivalence remain pending.
- [x] Angular database exercise sessions using existing lesson plans, SQLite worker, scene checks, local draft and cursor. Explicit completion rechecks the saved scene states. Full help parity and visual regression remain pending.

- [ ] Preserve CodeMirror editing, language modes, completion, editor settings, mobile controls, and saved drafts.
- [ ] Preserve live HTML/CSS/JavaScript previews and the current iframe sandbox restrictions.
- [ ] Preserve guided web build steps, validation, snapshots, project ideas, saved project artifacts, and ZIP export.
- [ ] Preserve SQLite practice worker, query limits, result/error presentation, and database lesson visualization state.
- [ ] Preserve C# simulator, input handling, progressive coaching, WebAssembly runtime, cancellation, timeouts, and isolation.
- [ ] Preserve Angular course playground, workspace files, project/playground modes, progress, ZIP/manual fallback, and WebContainers capability.
- [ ] Confirm user-authored code cannot access the Angular application's DOM, storage, credentials, or runtime outside the existing intentional capabilities.

## AI and external networks

- [ ] Preserve deterministic/rule-based coach and network-independent hints when optional models are disabled or unavailable.
- [ ] Preserve local Transformers model selection, download progress, cache state, worker cancellation, bounded queue, and on-device inference.
- [ ] Preserve user-configured OpenAI-compatible model endpoint behavior, key handling, consent, request limits, cancellation, and model output validation.
- [ ] Preserve Open Agentic Web discovery metadata, peer-network resolution, per-contact consent, execution logs, and credential isolation.
- [ ] Preserve local model feedback and external network feedback as separate providers; never silently send student code or progress to external services.

## Data and settings
- [x] Create and select local profiles through Settings, with isolated activity records and storage error reporting. Cross-tab activation during legacy practice is not verified.

- [ ] Preserve the legacy default learner's localStorage keys and migrate them without data loss.
- [ ] Preserve learner profile registry, active profile, per-profile records, profile isolation, and profile switching.
- [ ] Preserve IndexedDB Angular workspace schema and localStorage fallback; test fallback and quota failures.
- [ ] Preserve site language, RTL/LTR, theme, font, size, spacing, and sound settings.
- [ ] Preserve stars, weekly assessments, C# progress, learning-agent evidence, guided-web state, database visualization state, and learner drafts.
- [ ] Preserve the encrypted progress-linking protocol at `/api/progress/v1` and its revision/merge semantics.
- [ ] Preserve D1 course data and the existing schema; do not make a cloud schema change without a separate reviewed migration and recovery path.
- [ ] Test old local records with the new Angular app and verify both successful load and continued writes under the same learner profile.

## Design, accessibility, and device support

- [ ] Preserve color themes, fonts, iconography, layout, motion, reward effects, and current brand identity.
- [ ] Preserve Arabic-first RTL and English LTR behavior, including UI numbers and text direction.
- [x] Confirmation dialogs for project removals, idea deletion, snippet restoration and device unlink, with cancel-first keyboard focus. Route guards for unsaved project fields and HTML/CSS/JS lesson drafts.
- [ ] Verify keyboard-only navigation, focus restoration, dialog behavior, semantic landmarks, accessible names, and status announcements.
- [ ] Compare mobile, tablet, and desktop layouts at the same viewport and device scale as the baseline.
- [ ] Run responsive and visual regression checks for the learning shell, editor/preview, practice, progress, and settings views.
- [ ] Verify browser storage restrictions, low-resource devices, offline behavior where currently supported, and reduced-motion behavior.

## Build, deployment, and operations

- [ ] Keep the existing Vite application and production build deployable while the Angular implementation is isolated.
- [x] Add independent Angular type-check/build/test commands before considering any build switch.
- [ ] Verify route-level lazy loading and measured bundle sizes; include model/WASM assets in performance accounting.
- [ ] Identify and document the authoritative live host and production deployment before configuring an isolated preview.
- [ ] Verify current API routes, Worker/Durable Object configuration, D1 access, headers, CSP, and environment variables without changing production.
- [ ] Pass targeted unit, integration, end-to-end, accessibility, responsive, performance, and data-compatibility checks.
- [ ] Obtain explicit owner approval before any production deployment, domain/DNS change, production configuration change, or database mutation.

## 2026-12-13 · Interactive C# lessons

The lazy C# session supports trace frames, editable input and code, diagnosis, checked progression, hints, stars, weekly feedback, profile drafts and transfer artifacts. Home resolves new special lesson IDs. The optional local .NET runner uses the existing sandbox and on-demand runtime assets. Running .NET alone grants no credit. Full coaching, translation and device parity remain open.

Angular tests 98/98, typecheck and local production build passed. The C# curriculum check verified 585 solutions across 117 lessons, including 16 required input changes. Local Chromium at 375px passed first-lesson completion, reload, .NET execution, cancellation and home resume. No deployment.

## 2026-12-13 · Angular course workspace

The lazy course editor supports per-profile playground and project files, explicit save, step persistence, hints, snippet checks, experiment changes, quiz credit and local ZIP export. Final review requests a comment and an export. The CLI lesson provides manual instructions without awarding build credit. The editors for C# and Angular use textareas. Live WebContainers, semantic experiment checks, complete coaching and visual parity are open.

Node 24 workspace check covered 105 reference snippets and one manual build lesson. Angular 101/101 and C# 809/809 passed. Angular typecheck and production build passed with CommonJS warnings for jszip and sql.js. Local 375px Chromium checked comment rejection, quiz retry, reload, profile switching, mode separation, ZIP contents, manual build and final review with IndexedDB unavailable. No production changes.

## 2026-12-13 · Optional tutor

- [x] Device-level model selection, download progress, cancellation, previous-download marker, and weekly choice from three curated exercises. Tested controlled worker responses and real worker network failure.
- [ ] Verify actual weights, offline cache reuse, inference quality, resource limits and lesson-specific coaching across devices. A previous download marker cannot guarantee the browser retained cache entries.

## 2026-12-13 · Device linking

- [x] Manual create, join, sync, reveal/copy and unlink controls use the profile's existing encrypted sync client. Private drafts and Angular workspace files remain local.
- [ ] Cross-tab races and production-host verification remain open.

## 2026-12-13 · Attempt coaching

- [x] All six tracks expose an optional local hint after supported failed checks. Candidate selection uses the error, track and available line. Editing invalidates the hint. Existing checkers retain grading authority.
- [ ] Verify real model quality, lesson-by-lesson advice and offline behavior. Remaining coaching and practice migration are open.

## 2026-12-13 · Individual labs

- [x] Angular lab routes for all 349 exercises, two-stage hints, solution reveal, profile checkpoints, result tables, error feedback, native navigation, web interaction and completion rewards. Shared validators and isolated runtimes remain in use.
- [ ] Complete equivalence testing of every executable case, local model coaching, assistive technology, device layouts and visual comparisons. Retain the classic lab fallback.


## Lesson validation and Angular follow-up

- [x] Apply shared structural checks in both lesson editors. Exercise incomplete declarations, missing fields and valid reordered Movie properties in tests/angular-answer.test.mjs and scripts/check-angular-answers.py.
- [x] Check all 105 Angular file examples, 585 C# reference answers and 801 web edits. Reject empty submissions in the curriculum checks and prevent deletion-only web experiments.
- [x] Restore opt-in background sync on supported read views with a per-profile setting, cooldown and overlap guard. Unlink disables the setting.
- [x] Offer session-only external model settings and explicit per-request consent for a public topic hint. The provider receives the track and public title. Tests intercept provider traffic.
- [x] Show a short celebration on a newly earned star, with reduced-motion support.
- [ ] Verify real WebContainer installation and build in a supported browser. Local CLI compilation passed. The new in-browser path checks exit codes and the generated index before granting credit. ZIP remains available.
- [ ] Complete end-to-end equivalence testing of non-reference answers, coaching, editor behavior and recovery on different devices. Opening the reader alone does not establish correctness.
- [x] Use lazy CodeMirror for Angular project files and C# exercises, including mobile symbols, trace locking, separate undo histories and a plain editor fallback. Covered by scripts/check-angular-editors.py.
- [x] Refresh progress and home after encrypted imports, including other tabs. Local Firefox sessions use the repository Worker with SQLite Durable Objects in scripts/check-angular-sync.py.
