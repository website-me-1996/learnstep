# Account cloud migration (staged, not production)
  
The existing Vite release and code-based AES-GCM progress route are retained. The Angular follow-up introduces an account-based snapshot route, with Google authorization-code + PKCE, validated provider userinfo, HttpOnly Secure SameSite cookies, server-signed expiring sessions and revision-checked storage. The stable Google subject, not the email or a client-supplied learner ID, selects a separate Durable Object namespace. Snapshots include explicitly allowlisted learning storage keys and Angular workspace records, not the old link codes or external model credential settings. Unlike legacy link sync, these account snapshots are not end-to-end encrypted. 

## Staging prerequisites
- Create a Google OAuth web application; register the exact staging origin and redirect URI `https://<staging-host>/api/account/v1/callback`.
- Configure `ACCOUNT_ORIGIN` as the exact HTTPS origin (no trailing slash), `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, and a random high-entropy `ACCOUNT_SESSION_SECRET` of at least 43 characters via Worker secret/config management. Do not commit real secrets.
- Use an isolated staging Worker and isolated data bindings. The proposed route addition in wrangler.json does not change the existing object class, migrations, binding or D1.
- The Angular production output is still independent; do not switch the main build until parity and staging checks pass.

## Current slice
- Angular Settings sign-in, explicit consent for first upload of existing local records, fresh-browser restore, 30-second sync checks and reconnect, separate account guard, explicit conflict warning and local JSON export.
- The server accepts a maximum 4 MiB JSON snapshot, splits it into 64 KiB records and uses a single revision-checked transaction. Large projects/photos may exceed this limit; they must not silently be lost.
- Guest mode keeps the existing storage contracts. Account backup retains a local cache and sign-out leaves that cache on the device. Account switching with a bound cache is blocked; use separate browser profiles.
- Legacy link sync is still available. The cloud account flow is not a replacement for end-to-end encrypted sharing.
- No live Google account, production D1 or Cloudflare deployment is used in tests.

## Before deployment
- Verify actual Google login, isolated two-device restore, stale cookie/account switching, concurrent tabs, migration of existing learners and interrupted/quota-limited restoration. Test the full allowlist against all six tracks, practice, drafts, projects and settings.
- Expand storage beyond the snapshot cap with per-record synchronization and separate private binary/object storage; add explicit data export/import, conflict resolution and account deletion/session revocation. Review privacy notice and recovery.
- Test browser WebContainer builds, answer equivalence, local model, accessibility, device layouts, legacy route compatibility and hosted Angular before replacing production. Do not merge on failing CI or Workers Builds.
