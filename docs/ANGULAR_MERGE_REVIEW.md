# Angular migration review · 13 December 2026

**Draft for engineering review. Keep production on Vite.** The Angular build stays in `build/angular-app/browser`. The normal production build still writes `dist`. The migration also changes shared practice and local tutor files, so merging the branch could affect the current application even without a build switch.

GitHub reported the reviewed base `c100116791b29663982c0036183144f17cb9eaad` as the merge base before this review commit. Recheck the base and any deployment hooks before approving. The preserved pre-migration snapshot is `967336032c8a1c77ce088db600d72ce616a04cf8`. It is not a verified production release.

## Reproduce locally

Use Node 24.15+ in the Node 24 line for the full verification. Install Python Playwright and Chromium for the browser checks. Set CHROMIUM_PATH to a Chromium executable to include the legacy layout suite on non-Windows hosts. AXE_SCRIPT can point to a local axe.min.js to scan the open confirmation dialog.

```sh
npm ci
npm test
npm run build
npm run verify:angular
python scripts/check-angular-routes.py
python scripts/check-angular-practice.py
python scripts/check-project-dialogs.py chromium
```

The local preview uses a loopback origin, the global headers in public/_headers and a navigation fallback. API requests return 404 on this origin. The tests do not require live credentials or learner records. Local routing does not establish how a hosting provider will handle the same requests.

## Evidence

| Check | Observed result |
| --- | --- |
| Legacy on Node 24.24.0 with Chromium | 1,446 passed, zero failed or skipped. Vite built and validated all 614 lessons |
| Legacy on Node 20.20.2 with npm 10 | Clean installation and Vite build passed with engine warnings from newer tooling. After fixing the CSS test loader, all 1,446 tests passed with CHROMIUM_PATH and NODE_OPTIONS=--experimental-websocket |
| Angular | 139 tests passed, strict development and optimized production builds passed |
| Curriculum | 54 HTML, 94 CSS, 119 JavaScript, 124 database, 106 Angular and 117 C# lessons. Built JSON matches both tracked copies byte for byte. All six English packs match the tracked versions |
| Lesson checks | 801 web edits, 585 C# solutions, 105 Angular file exercises and one manual-build lesson. Database scene checks run in the legacy suite |
| Angular Chromium at 375px | Each lesson opened in both languages from its track and returned to the list. One curriculum request per track per language before reload. Direct entry and reload sampled on the last lesson of each track |
| Practice Chromium at 375px | 349 labs and the guided invitation opened in both languages. Verified initial workspace, empty progress, horizontal bounds and return link on all 350 entries |
| Dialogs | Arabic and English Chromium checks passed under the local header policy. Earlier cross-engine results are in MIGRATION_PROGRESS.md |

The route checks verify rendering and navigation. They do not complete every exercise, score translation quality, or demonstrate full visual parity. Node 20 alone cannot run Angular 22 builds.

## Release artifact sizes

The initial linked JavaScript and stylesheet total 330,728 bytes (101,303 bytes using local gzip). Angular CLI estimates 88.29 kB transfer. Actual transfer depends on server compression and caching.

| Group | Bytes on disk | Gzip bytes |
| --- | ---: | ---: |
| Local tutor worker and ONNX runtime assets | 55,790,951 | 13,597,980 |
| .NET assets including manifest | 47,805,311 | 17,727,053 |
| SQLite WebAssembly | 688,280 | 337,892 |
| Entire browser output, 503 files | 120,357,211 | 35,313,084 |

The total includes lazy assets, not separately downloaded model weights. All 405 .NET manifest hashes passed. The SQLite binary matches the installed package. CommonJS warnings for jszip and sql.js and the large tutor chunk warning remain. Check per-file limits on the selected preview host before uploading the large WASM files.

## Before marking ready

1. Identify the provider and current deployment ID from the authenticated hosting dashboard. Check build triggers for main, Node versions, routing, headers, API bindings and environment separation. Test an isolated hosted preview without production credentials.
2. Resolve open parity items in FEATURE_INVENTORY.md, especially model workflows, sync and recovery, full interactive evaluation and rewards, visual regressions, assistive technology and physical-device tests. Review English text independently of file checks.
3. Verify sync revision conflicts and failed writes against isolated test infrastructure. Never use production data for this review. Exercise a rollback on the isolated host using the process in ROLLBACK.md.
4. Obtain owner approval before merging. Production deployment, DNS, shared configuration and database changes require separate approval.
