# Account cloud release gate

The application already implements OAuth authorization-code flow with PKCE, signed short-lived login cookies, revocable D1 sessions and revision-checked backups. This checklist is for an authorized operator; never commit or paste secrets into GitHub, tickets or logs.

## Staging before production

1. In Google Auth Platform > Clients, select the intended Web application OAuth client. Confirm the client ID and currently active client secret belong to that same client.
2. Register exactly `https://learnstep-staging.ahmed-esssam-ashour.workers.dev/api/account/v1/callback` as an authorized redirect URI. Do not reuse arbitrary branch preview hostnames.
3. On the staging Worker only, verify an independently approved learner D1 binding named `LEARNERS_DB` and apply the checked-in learner migrations to that database only. Do not bind the production learner database to a branch preview.
4. Set the staging Worker's `ACCOUNT_ORIGIN` to `https://learnstep-staging.ahmed-esssam-ashour.workers.dev` and `ACCOUNT_D1_ENABLED` to `true`. Configure `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, and `ACCOUNT_SESSION_SECRET` as server-side secrets (the latter must be a securely generated random value of at least 43 characters). Do not expose values to the browser.
5. Check `GET /api/account/v1/health` on the configured origin. Require HTTP 200 and all four booleans (ready, schemaReady, loginConfigured, legacyBinding) to be true. This proves schema/config availability, not Google credential validity.
6. Sign in using a designated test account. Confirm the callback returns to Settings with success, the account status is authenticated, and no raw credential appears in logs or client storage. For `token_invalid_client`, verify the actual active OAuth client secret and ID in the provider console and Worker settings; source-code changes cannot correct mismatched credentials.
7. Use two independent browser profiles on staging. Upload synthetic learning progress after consent; restore on the second profile, edit a draft, synchronize back, check that divergent edits require review and that a stale restore confirmation cannot replace local data. Verify logout revokes the session. Do not use real learner data for tests.

## Production approval gate

Require successful exact-head verification, D1 integration, real staging inference and real authenticated staging test; verify preview deployment separately. Record current deployment version and backup/rollback plan before any production change. The production callback, if the owner approves configuration, is `https://learn-step.dev/api/account/v1/callback`. Verify canonical origin, bindings, migrations, active secrets and health on that deployment. Do not promote while any required check fails.

Current evidence: d0ef519 passed Learn Step verification and D1 local integration; live staging WASM check passed, but both model browser checks failed with ERR_QUIC_PROTOCOL_ERROR on the published staging WASM request. Public health endpoints could not be read from this chat. Real Google sign-in and live D1 backup remain unverified. Do not label them complete.
