# Angular Migration Progress

Last updated: 2026-12-12
Working branch: `feature/angular-migration`

## Current status

**Status: baseline secured and documented; Angular application migration has not started.** The current production-capable application remains the Vite/JavaScript application. No production deployment, D1 mutation, domain change, PR, or Cloudflare configuration change has been performed.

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

## Verification baseline

Historical results on the branch before this documentation change:

- `npm run build`: passed; course data validation covered 614 lessons.
- `npm audit`: zero reported vulnerabilities after the dependency update.
- Targeted test subset: 21/21 passed in the prior checkpoint.
- Full baseline test run on `main` before the dependency update: 1,385/1,402 passed and 17 failed. Failures included legacy layout-marker assertions and a responsive touch-target check. This is a baseline to investigate, not a current full-suite pass.
- The dependency update increased two generated WASM files to approximately 26.8 MB and 28.35 MB. Re-measure after Angular build splitting and before any deployment.

No commands in this documentation-only checkpoint are represented as newly run. Re-run the production build and relevant checks after any source or dependency change.

## Unverified / blocked facts

- [ ] Authoritative production host and current live deployment commit.
- [ ] Whether the repository's Netlify or Vercel configuration matches the active production project.
- [ ] A verified preview/staging deployment target with isolated environment variables.
- [ ] Angular migration, old-data compatibility, visual parity, accessibility, and end-to-end coverage.
- [ ] Full test suite baseline failures classified against the current branch.

Cloudflare DNS/edge presence alone does not prove that Pages or Workers serve the site. The Cloudflare account inspection did not identify a matching Pages project or Worker. Do not infer the deployed commit from the backup tag.

## Files changed in the documentation checkpoint

- `README.md`
- `AGENTS.md`
- `docs/CURRENT_ARCHITECTURE.md`
- `docs/FEATURE_INVENTORY.md`
- `docs/MIGRATION_PLAN.md`
- `docs/MIGRATION_PROGRESS.md`
- `docs/ROLLBACK.md`

## Next actions

1. Re-run `npm run build` and review the current dependency audit/build output.
2. Re-run the full test suite and report each baseline failure as unchanged, fixed, or newly introduced.
3. Confirm Angular and Node/TypeScript compatibility, then create an independent strict Angular build without switching the Vite production build.
4. Implement a typed data-access layer and verify legacy learner-storage compatibility before moving any views.
5. Keep all external publication and production changes behind an explicit approval gate.
