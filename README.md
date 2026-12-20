# HAG Studio HQ

Private executive workspace for HAG Studio. The application is a React/Vite frontend served by a Cloudflare Worker, with D1 for structured records and R2 for file objects.

## Architecture

- Cloudflare Worker: `hag-studio-hq`
- D1 binding: `DB` → `hag-studio-hq-db`
- R2 binding: `FILES` → `hag-studio-hq-files`
- Static assets binding: `ASSETS` → Vite production output in `dist/`
- Authentication: CEO-only session cookie, PBKDF2-SHA256 password hash, HMAC-SHA256 session signature, 8-hour session lifetime, and login attempt throttling.
- AI employees: five records are seeded as `paused`; activation is explicitly blocked until an AI runtime and permission tests are implemented.

## Local development

1. Install Node.js 20 or newer.
2. Install dependencies with `npm install`.
3. Copy `.dev.vars.example` to `.dev.vars` and configure local-only values.
4. Run `npm run dev` for the frontend development server.
5. Run `npm run build` to type-check and build the production assets.

Never commit `.dev.vars`, passwords, password hashes, API tokens, or session secrets.

## CEO password hash

Run `node scripts/create-password-hash.mjs` in an interactive terminal. Enter the password when prompted; input is not echoed. The script outputs a PBKDF2-SHA256 hash using 210,000 iterations and a random salt. Store the output only as the Cloudflare Worker secret `CEO_PASSWORD_HASH`. Do not paste the plaintext password or hash into GitHub source files.

## Pre-deployment requirements

Before the first deployment:

1. Confirm the Cloudflare Worker bindings in `wrangler.toml`.
2. Confirm that the two D1 migrations are ready to be applied/recorded by Wrangler. The current D1 tables were provisioned earlier; the migration files use `IF NOT EXISTS`. Do not manually fabricate Wrangler migration history.
3. Set Worker secrets securely: `CEO_EMAIL`, `CEO_PASSWORD_HASH`, and a randomly generated `SESSION_SECRET` (at least 32 random bytes).
4. Use a least-privilege deployment credential. Do not reuse credentials belonging to another application.
5. Deploy to a preview/staging environment first and test authentication, throttling, session expiry, CRUD operations, approval decisions, task transitions, file upload, and mobile layout.
6. Keep all AI employees paused. Do not enable them until the AI runtime, workflow handoffs, and no-external-communication restrictions are implemented and tested.

See [DEPLOYMENT-CHECKLIST.md](./DEPLOYMENT-CHECKLIST.md) for the operational gate.

## Current status

Source is maintained in the private GitHub repository. CI validates TypeScript and the production build. Cloudflare resources exist, but the Worker has not been deployed. No CEO secrets have been configured. Do not treat a successful CI build as a live deployment or end-to-end test.
