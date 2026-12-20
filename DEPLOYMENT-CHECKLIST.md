# HAG Studio HQ — Deployment Gate

This checklist stops immediately before the first Cloudflare deployment. A checked source/build item does not imply that a live Worker has been deployed or tested.

## Verified

- [x] Dedicated D1 database exists: `hag-studio-hq-db`.
- [x] Dedicated R2 bucket exists: `hag-studio-hq-files`.
- [x] `wrangler.toml` points to the dedicated D1 database and R2 bucket.
- [x] Required application tables exist in D1: users, agents, leads, projects, tasks, approvals, alerts, activity_log, daily_reports, login_attempts.
- [x] Exactly five AI employee records are present and all are `paused`.
- [x] No live client/project/task/approval records were inserted as test data during preflight.
- [x] GitHub Actions has previously completed the TypeScript + Vite production build successfully.
- [x] CEO session email comparison is normalized to lowercase.
- [x] Password hash helper now reads the password without echoing it to the terminal.
- [x] No deployment has been performed.

## Must be completed before deployment

- [x] Confirmed GitHub Actions run #9 for commit `340961b58f59e21dd52bb35a51a0751dc30751dc` completed successfully (dependency install + TypeScript + Vite production build).
- [ ] Set `CEO_EMAIL` as a Cloudflare Worker secret/secure variable.
- [ ] Generate and set `CEO_PASSWORD_HASH` using `node scripts/create-password-hash.mjs` in a private interactive terminal.
- [ ] Generate and set `SESSION_SECRET` using a cryptographically secure random generator (at least 32 random bytes).
- [ ] Confirm the deployment credential has only the permissions needed for this Worker, its D1 database, and its R2 bucket. Do not use a token belonging to another application.
- [x] Confirmed D1 schema, columns, indexes, and five paused agent records match the checked-in migrations. No `d1_migrations` history table exists yet; let Wrangler apply/record the idempotent migrations during the first controlled deploy. Do not manually create a fake migration-history record.
- [ ] Confirm the deployment target and preview hostname.
- [ ] Review backup/restore approach for D1 and R2 before storing real client data.

## First preview acceptance tests

- [ ] Login succeeds with the CEO account.
- [ ] Incorrect login is rejected and the rate limit blocks repeated failures.
- [ ] Logout clears the session; expired/invalid sessions are rejected.
- [ ] CEO-only API endpoints reject unauthenticated requests.
- [ ] Add lead, project, task, approval, and alert flows work and are recorded in activity_log.
- [ ] Approval decisions require CEO session; rejection/revision requires a note.
- [ ] Task transitions cannot skip stages; returned tasks require a correction note.
- [ ] File upload to R2 works; file size/type and retrieval access are reviewed.
- [ ] Mobile RTL layout is checked on a real phone.
- [ ] Security headers and browser console/network errors are reviewed.
- [ ] All five AI employees remain paused and activation remains blocked.

## Explicitly out of scope for first deployment

- AI employee runtime, autonomous execution, and task handoff engine are not complete.
- Lead discovery integrations and external messaging integrations are not enabled.
- Automated backup/restore is not yet implemented or tested.
- No public client access or customer-facing portal is configured.

## Stop conditions

Do not deploy if the latest CI run is red, any CEO secret is missing, the D1/R2 bindings do not match the dedicated resources, or the deployment credential requires broad unrelated permissions. Do not start AI employees as part of the first deployment.
