# Rollback and Recovery

## Safety status

The repository backup branch and tag both reference:

`967336032c8a1c77ce088db600d72ce616a04cf8`

Remote references:

- `origin/backup/pre-angular-migration`
- `refs/tags/pre-angular-migration-v1`

This is the preserved pre-migration repository snapshot. It has **not** been proven to match the currently deployed production commit. Do not identify it as the live deployment or redeploy it without confirming the active host and deployment record.

## Repository recovery

1. Preserve all current work. Do not reset a shared branch, force-push, delete the migration branch, or rewrite history.
2. Fetch the references and verify their commit IDs:

   ```powershell
   git fetch origin --tags
   git show --no-patch --format=fuller pre-angular-migration-v1
   git show --no-patch --format=fuller origin/backup/pre-angular-migration
   ```

3. For an isolated inspection of the saved baseline, use a separate worktree or a fresh clone. Avoid switching or resetting a worktree containing uncommitted changes.
4. Continue migration recovery on `feature/angular-migration` with a revert commit or a new branch as appropriate. Do not move or rewrite `main`.

The original non-Git directory and the external local-edit archive are separate recovery sources. Keep them intact until the owner confirms the migration no longer needs them.

## Learner data recovery

- Browser localStorage and IndexedDB records are on each learner's device. The migration must not clear, rename, or overwrite them. Test compatibility against copied/synthetic fixtures before reading or writing a real profile.
- Progress-linking data is encrypted client-side and stored by the Worker in a Durable Object. Do not attempt to restore or alter it by changing the course D1 database.
- The course D1 SQL backup and deployment-settings archive are stored outside the Git repository. The course export must remain private to the recovery process; never commit it.
- If D1 restoration is ever required, first identify the exact target and obtain owner approval. Restore into a newly created isolated database where possible, verify integrity and all six track counts, and only then consider a separately reviewed cutover. Never drop or overwrite the existing production database as a rollback shortcut.

## Hosting and production recovery

1. Identify the authoritative production host, project, and currently serving deployment using the provider's deployment history. Cloudflare DNS/edge presence and the repository backup tag are not sufficient evidence.
2. For a production incident, use the provider's documented rollback to the verified pre-migration deployment. Do not run `npm run deploy`, change DNS, or edit shared production configuration as an exploratory action.
3. Verify the homepage, course routes, lesson data, learner progress, practice execution, `/api/progress/v1`, security/isolation headers, and nested-route refresh after recovery.
4. Record the deployment identifier and smoke-test results. Keep the Angular preview isolated until the owner explicitly authorizes production changes.

No production deployment has been attempted as part of this migration checkpoint.
