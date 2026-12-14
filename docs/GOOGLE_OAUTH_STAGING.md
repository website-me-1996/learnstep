# Isolated Google sign-in staging
This is a runbook, not a deployed environment. Production Worker 1, DNS and both production databases are untouched.

1. In the correct Cloudflare account create a new D1 named learnstep-learners-staging. Save its UUID; do not use learnstep-learners-v1. Use an isolated Worker learnstep-staging with workers.dev only.
2. Clone branch feature/d1-learner-cloud-20261214 and install dependencies with Node 24.15.0. From the repo root, run:
   node scripts/configure-cloud-staging.mjs STAGING_UUID https://learnstep-staging.YOUR_SUBDOMAIN.workers.dev
   The ignored config refuses the production database and production domain. Confirm the actual workers.dev origin in Cloudflare. Never commit the generated file.
3. Authenticate Wrangler in your own browser (npx wrangler@4 login), then:
   npm ci
   npm run build:cloudflare:angular
   npx wrangler@4 deploy --config wrangler.staging.local.json --dry-run
   npx wrangler@4 d1 migrations apply learnstep-learners-staging --config wrangler.staging.local.json --remote
   npx wrangler@4 deploy --config wrangler.staging.local.json
   Review each command's target before confirming. Only the separate staging DB receives migrations. Login starts disabled.
4. Google Cloud Console > Google Auth Platform > Branding, Audience, Clients. Configure an External test app with yourself as a test user. Create a Web application client named Learn Step Staging. Authorized redirect URI: exact staging origin + /api/account/v1/callback. If Google rejects the domain, use an owned dedicated staging subdomain and update the staging config/guard deliberately, never weaken the origin check. No Gmail or Drive permissions; only openid email.
5. Store GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET and a unique high-entropy ACCOUNT_SESSION_SECRET directly as Worker runtime secrets, not build variables, chat, or Git. Generate the session secret locally (node -e "console.log(require('node:crypto').randomBytes(48).toString('base64url'))"). Set ACCOUNT_D1_ENABLED to "true" in the ignored config only once all prerequisites are ready; redeploy the staging config. Do not set this flag on production.
6. Run node scripts/check-cloud-staging.mjs EXACT_STAGING_ORIGIN. This read-only smoke test verifies schema, anonymous rejection and OAuth redirect/PKCE. It does not authorize a real account.
7. Real browser test: open staging /settings, sign in with the test Google account, complete a disposable lesson and practice exercise, sync, check last cloud save. In a separate browser or phone sign in with the same account and verify the actual exercise/progress. Check a different test account has no access to the first. Check logout and stale-device conflict behavior. Only disposable records. Capture non-secret result evidence.
8. Production gate: real staging OAuth, D1 restore, WASM delivery and outstanding WebContainer test must pass; review device-cache privacy and data limits. No automatic main merge or production cutover.

Google setup: https://developers.google.com/workspace/guides/create-credentials
Cloudflare setup: https://developers.cloudflare.com/workers/ci-cd/builds/configuration/
