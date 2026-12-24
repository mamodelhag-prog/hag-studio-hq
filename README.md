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

## Deployment and safety

- Production Worker: `https://hag-studio-hq.mamod-elhag.workers.dev`
- Worker secrets are configured in Cloudflare: `CEO_EMAIL`, `CEO_PASSWORD_HASH`, and `SESSION_SECRET`.
- GitHub Actions validates builds and deploys `main` to Cloudflare Workers.
- A temporary login diagnostic distinguishes a CEO email mismatch from a password/hash verification failure. It never exposes secret values and should be removed after the login issue is resolved.
- Keep all AI employees paused. Do not enable them until the AI runtime, workflow handoffs, and no-external-communication restrictions are implemented and tested.
- A successful CI build is not an end-to-end authentication test.

See [DEPLOYMENT-CHECKLIST.md](./DEPLOYMENT-CHECKLIST.md) for the operational gate.

## Current scope limits

The dashboard shell and operational data flows are not a fully autonomous AI agency. AI employee runtime, external lead discovery, outbound messaging integrations, automated backup/restore, and public client portal remain out of scope until separately implemented and tested.


Auth diagnostics and password-helper fix merged after successful CI validation on 2026-12-24.
