# Angular parity follow-up — 2026-12-14
Base reviewed: f2d98ab7371a4b81f70fda52a2baa95a0a9576fd, stacked draft PR #24. Production remains unchanged.

## Tutor regression
The latest live staging jobs 151374054126 and 151374054035 passed real inference and new-worker offline restart for both pinned models. The separate Verify job failed 2 Angular unit tests: tests access the worker immediately after enabling; a newly unconditional await deferred creation even outside staging. Restore synchronous worker creation when runtime registration is unnecessary; assign the pending promise before creation to avoid a synchronous failure leaving stale startup state. Retain staged asynchronous registration and generation checks. Add an explicit test for cancellation before registration finishes and re-enabling the selected model. No assertion removed. Live model behavior must still be rechecked after this change.

## Evidence and scope
* 614 lesson source counts (HTML 54, CSS 94, JS 119, SQL 124, Angular 106, C# 117) and six English packs verified by existing artifact audit; no curriculum modification.
* Earlier successful staged checks: 149 C#/.NET Practice code steps (actual compiler); 610 choice/interaction steps; real WebContainer install/build/output; both models online/offline (already open page, new worker). These are bounded scenarios, not proof of all semantic variants or entire site cold-offline.
* Existing browser route scripts verify all 614 reader routes and 350 practice entries in both languages at 375px, but are not routine CI gates. Make these checks routine with isolated contexts and report independently per track. Account bootstrap anonymous status read may be expected; no cloud mutations permitted.
* Remaining inventory gaps: full legacy-versus-Angular agent flow and external-peer consent/log parity; reward coverage and full weekly remediation; historical special-track resumes lacking stable IDs; physical device and accessibility comparison; data migration/real Google account integration (deferred); production Worker build status. Do not mark these closed merely from navigation or unit checks.
* No merge, no production data or deployment change, no Google credentials.

## Automated bilingual route gate
Added independent 11-job CI matrix: all six lesson tracks (614 total routes) and all five practice tracks (350 entries), Arabic and English, 375 CSS px viewport; check expected order/route, actual reader/editor, empty practice checkpoints, no horizontal overflow, no console page errors or HTTP errors, return navigation and sampled reloads. Allow only anonymous account status on lesson routes; reject cloud mutations. This is a route/rendering audit, not full behavior comparison or native migration proof. All jobs remain pending until run.
Replaced repetitive apt-first Playwright installation with shared browser-download and actual Chromium launch preflight, installing OS dependencies only when needed. This avoids unrelated third-party apt feed failures where libraries are already present; it still fails closed if actual launch fails. No browser assertions skipped.
