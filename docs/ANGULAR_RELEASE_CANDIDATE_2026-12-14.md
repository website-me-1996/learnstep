# Angular release candidate — 2026-12-14

Do not merge into main or deploy production until the owner approves the final interface changes, all exact-head checks pass, and live preview/production prerequisites are verified.

## Evidence
- Main rollback Git ref: backup/main-before-angular-20261214, 9cdd6b1aa1f96f07cbb565edaa1ce89ef95da32a.
- Candidate starts at 939da8baf42ce0ea14a93b2ab8e2b39d64e1b22c, which is 100 commits ahead of main and zero behind; includes the stacked Angular/D1 work and preview fix.
- Verify 49215457815: all 21 jobs passed, including actual browser inference, .NET, WebContainer, and two isolated browser account recovery and stale-confirmation regression. D1 49215457838 and live staging 49215457885 passed. Earlier intermediate PR failures do not justify merging stale heads.
- User confirmed actual Google sign-in, successful cloud save, and restoration in an independent incognito browser on staging. Dashboard read-only inspection confirmed staging uses separate learnstep-learners-staging D1 and tracks feature/d1-learner-cloud-20261214. Live staging is NOT yet the final candidate.
- Legacy main bundle reduced from 813.52 to 506.87 kB; Angular initial optimized output 436.99 kB (117.36 kB estimated transfer). Remaining 506.87 kB main chunk and 535.53 kB worker warning are targeted by candidate splitting. Fresh build and actual model verification required.
- Both assembled Cloudflare asset packages passed file size/count audit; this is not a successful Cloudflare branch preview deployment. Check Builds for the exact candidate commit. Do not substitute a production deploy for a preview.

## Prepare without deploying
- Candidate config wrangler.production-angular.json preserves Worker name, D1 ID, migrations and Durable Object identity from wrangler.json, uses packaged Angular assets, and requires three OAuth/session secrets. Root legacy config is untouched.
- Build candidate locally/CI: npm run build:angular && node scripts/prepare-cloudflare-assets.mjs angular. No remote deployment in this command.
- Configure a separate Production Web application OAuth client in Google. Origin https://learn-step.dev; exact callback https://learn-step.dev/api/account/v1/callback. Keep staging credentials intact. Check consent audience/publishing status and authorized domain/verification.
- In the actual production Worker confirm name/route and intended D1 binding; check schema and record current Worker version, configuration, D1 backup and rollback procedure. Never point previews at production D1. Prepare the Production secrets in the dashboard only as part of an approved rollout; editing secrets can deploy a new Worker version. Do not commit values.
- Before deploying, ensure the production build uses the candidate config and actual target Worker, not the staging target or legacy output. Confirm existing custom-domain route and current automatic build settings; main merge can deploy automatically.
- After interface revisions, run exact-head checks and live candidate preview. Do not change production branch, secrets, routes, or account binding before release authorization. On approved release, test production health, Google sign-in, cloud save/restore, model inference and core learning routes. If regression occurs, restore the previous Worker version and inspect compatible schema; do not overwrite the database from an old backup without explicit approval.

## Owner clarification — test cloud data only
The Google OAuth login/save/restore exercise so far used the separate staging Worker and staging D1 with synthetic records. It does not verify a production OAuth client, production D1 contents, live users or production account migration. Do not copy, merge, or promote staging learner rows or OAuth/session secrets to production. The existing production-candidate D1 ID is only a proposed configuration; verify ownership, purpose, schema, backup and whether it is safe/appropriate for real users before enabling it. Provision a separate real production learner database if that binding is unsuitable, with explicit owner approval. Keep course data and existing learner/legacy records intact. Test production sign-in and restore with a dedicated test account after authorized rollout, never with real student records initially. No production cloud enablement, secrets, deployment or database changes are authorized by UI work.
