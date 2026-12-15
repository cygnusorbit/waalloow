# WaallooW

Platform core plus sellable modules (BackScreen, CreativeStudio). Next.js 16, TypeScript, Tailwind, Drizzle + MySQL, Better Auth.

Release history: [CHANGELOG.md](CHANGELOG.md). The latest entries are copied under "Changelog" below.

## Run it locally

```
bash scripts/dev-check.sh     # starts MySQL (Docker), installs, migrates, seeds, then runs every check
npm run dev                   # http://localhost:3000  (sign in at /login)
```

`dev-check.sh` creates `.env.local` the first time (random secrets; the local Master email and password are inside it).
Results are written to `scripts/logs/`. `.env.example` lists every setting.

## Deploying to Hostinger (dev test site)

Hostinger Node.js app, deployed from the GitHub `main` branch (Node 22.x, Next.js preset). Settings go in the Hostinger deploy form, not in `.env` files.

1. Environment variables (form): `DATABASE_URL`, `BETTER_AUTH_SECRET`, `SECRETS_KEY`, `BETTER_AUTH_URL` (the site URL), `PLATFORM_HOSTS` (the site host name), `EMAIL_FROM`. `.env.example` lists every setting.
   - `DATABASE_URL` must be a full URL: `mysql://USER:PASSWORD@HOST:3306/DB_NAME`. URL-encode special characters in the password (`@` becomes `%40`, `|` becomes `%7C`). Use `127.0.0.1` as the host inside Hostinger; `srvNNNN.hstgr.io` is only for connections from outside. Replace only the host inside the full URL: a value that is just `127.0.0.1` fails the build with "not a valid URL".
   - Do not fill unused optional settings with a placeholder such as `#`. A `#` in `AI_IMAGE_PROVIDER`, `SMTP_HOST`, `SMTP_PORT` or `STORAGE_DIR` breaks requests or email. Delete the row, or set `AI_IMAGE_PROVIDER=mock`. Port 465 needs `SMTP_SECURE=true`.
   - Email (sign-up links and the delivery email): sign in at `/admin`, open Integrations > SMTP and sender, enter the mailbox and use the test email, or use Connect to Gmail (no app password; you first create an OAuth client of type Web application in Google Cloud, and the page shows the redirect address to add; `BETTER_AUTH_URL` must be the site address that Google redirects back to). Alternative: the variables `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS` and `EMAIL_FROM` in the Hostinger form, then Save and Redeploy; they are used when nothing is saved on that page. Without either, email is off: customers cannot sign up by email link and no delivery email is sent. Password sign-in for the Master still works. A mailbox on your own domain gives the best delivery; the temporary `hostingersite.com` address cannot have one.
2. Build: `next.config.ts` sets `turbopackPluginRuntimeStrategy: "workerThreads"` because the Hostinger build sandbox blocks loopback connections.
3. Create the tables and the Master account once, from your own computer (hPanel > Databases > Remote MySQL: turn on External connections and add your public IP; turn it off again afterwards):

```
DATABASE_URL='mysql://USER:PASSWORD@srvNNNN.hstgr.io:3306/DB_NAME' npm run db:migrate
DATABASE_URL='...' BETTER_AUTH_SECRET='same as the Hostinger form' SEED_MASTER_EMAIL='you@example.com' SEED_MASTER_PASSWORD='12+ characters' npm run db:seed
```

   Use straight quotes `'`, not curly quotes. Until both commands have run, every page fails with "Table ... doesn't exist" and the site shows a generic error page.
4. Sign in at `/admin` with the Master email and password, then change the password and rotate any secret that was ever pasted into a chat or terminal history.
5. If a page shows an error, open Hostinger Runtime logs and look for `[db] ... failed: code=...`. `ER_ACCESS_DENIED_ERROR` means a wrong user, password or host; `ECONNREFUSED` or `ETIMEDOUT` means the host or port cannot be reached; `ER_NO_SUCH_TABLE` means `db:migrate` has not run.

## What Phase 1 contains

- Data layer: every tenant table is read and written through `scoped()` (src/core/db), so a tenant id is always applied.
- Auth: Better Auth with email + password (12+ characters), two-factor, and the admin plugin. The sign-in form has a "Remember me" slide switch (on by default; off ends the session when the browser closes). The Master is a user with role `admin` who is also owner/admin of the platform tenant (src/core/auth).
- Admin area `/admin` (Master only): dashboard, audit log, security (2FA set-up), SMTP and sender (email settings). The menu is built from module manifests and the saved `menu_order`.
- Tenancy: host to tenant resolution (verified domains only, suspended tenants never resolve), entitlement chain (platform, parent ceiling, plan, module switches).
- Payments foundations: gateway adapter interface plus a manual adapter, price/order/payment/invoice tables, one credits ledger with idempotency and no-overdraft spending, tax maths. Stripe and the other gateways come in phase 4.
- Per-tenant config (theme, email, GHL) stored by namespace, secrets encrypted with `SECRETS_KEY`.
- Seed: `npm run db:seed` creates the platform tenant, starter plans (placeholders) and the Master account.

## Commands

`npm test` (unit tests, plus real-MySQL tests when `DATABASE_URL` is set), `npm run typecheck`, `npm run lint`, `npm run build`, `npm run db:generate`, `npm run db:migrate`, `npm run db:seed`.

## Changelog

<!-- changelog:start -->
<!-- Generated from CHANGELOG.md by .patch-backups/sync_readme_changelog.py. Do not edit between these markers. -->

Latest release: **0.0.9**. Full history: [CHANGELOG.md](CHANGELOG.md).

### [0.0.9] - 2026-12-15

- **Connect to Gmail** on the SMTP and sender admin page (`/admin/smtp-sender`): save a Google Cloud OAuth client (Client ID and Client secret), click Connect to Gmail, approve on Google's screen, and mail is sent through the Gmail API with no app password. Shows Connected as the address, with Disconnect (revokes the permission at Google). A test email goes to the Master after connecting. The refresh token and client secret are saved encrypted (config namespace `email_google`) and the audit log records connect, disconnect and client changes without secrets. At each level a connected Gmail account wins over saved SMTP settings; then the platform, then the `SMTP_*` variables. Files: new `src/core/email/google.ts`, `google-actions.ts`, `src/components/gmail-connect-form.tsx`, `src/app/admin/smtp-sender/connect/route.ts`, `callback/route.ts`; changed `src/core/email/settings.ts` (`resolveMailerWithSource`, `composeTestEmail`), `src/core/config/tenant-config.ts` (secret namespace), `src/app/admin/smtp-sender/page.tsx`. Tests: `google.test.ts`, `google.integration.test.ts`.

### [0.0.8] - 2026-12-15

- New admin page **SMTP and sender** (Master only, menu group Integrations, `/admin/smtp-sender`): enter the mailbox (host, port, secure-connection slide switch, username, password, sender name and address) and send a test email. Saved encrypted in `tenant_config` (namespace `email`), logged in the audit log without secrets. Mail is sent with this tenant's saved settings, then the platform's, then the `SMTP_*` variables (plan 3a item 10). Files: new `src/core/email/settings.ts`, `actions.ts`, `src/components/smtp-sender-form.tsx`, `src/app/admin/smtp-sender/page.tsx`; changed `src/core/auth/index.ts` (sign-up link), `src/modules/backscreen/deps.ts` and `service.ts` (delivery email, new `getMailer`), `src/core/modules/core.ts` (menu), `src/core/email/send.ts` (connection timeouts so a wrong host cannot hang a page). Tests: `settings.test.ts`, `settings.integration.test.ts`.
- Email set-up: `.env.example` now lists `SMTP_SECURE`; the README Hostinger steps say which variables turn email on and what stays off without them. New `src/core/email/smtp-env.test.ts` (4 tests for `smtpFromEnv`: off without a host, defaults, port 465 with TLS, empty login).

### [0.0.7] - 2026-12-15

- Sign-in form: new "Remember me" slide switch (on by default). On keeps the 7-day session; off ends the session when the browser closes (Better Auth `rememberMe`). Files: `src/components/login-form.tsx`, new reusable `src/components/toggle-switch.tsx` (native checkbox with `role="switch"`, keyboard and screen-reader friendly, no motion with reduced-motion). The magic-link sign-in is unchanged.
- README: Auth bullet mentions the switch.

### [0.0.6] - 2026-12-15

- Database errors now log their real cause. Drizzle only reports "Failed query", so the Hostinger runtime log never showed why a query failed. New `src/core/db/describe-db-error.ts` (with tests in `describe-db-error.test.ts`) builds a one-line, secret-free summary (code, errno, sqlState, address, port, message; never SQL or values), and `src/core/db/client.ts` logs it as `[db] query failed: ...` for `query`, `execute` and `getConnection`.
- README: Hostinger section now says to replace only the host inside the full `DATABASE_URL` (a value that is only `127.0.0.1` fails the build with "not a valid URL"), and how to read the new `[db]` log lines.

### [0.0.5] - 2026-12-15

- README: new "Deploying to Hostinger (dev test site)" section: environment variables, `DATABASE_URL` format and encoding, why `#` placeholders break the app, the `workerThreads` build setting, and the one-time `db:migrate` and `db:seed` steps.
- Moved the four Mac launcher scripts (`Start WaallooW.command`, `Run WaallooW check.command`, `Probe Docker.command`, `Restart Docker and run check.command`) from the project root into `.patch-backups/` (not tracked by git); each now changes to the project root first. No app code change.
- README now has a "Changelog" section (latest 5 entries, between markers) and a link to `CHANGELOG.md` at the top. New `.patch-backups/sync_readme_changelog.py` is run by `.patch-backups/update_version.py` on every release, so the README copy updates itself.
<!-- changelog:end -->

## Known gaps

- `/tenant` is hidden (404) until the tenant surface is built.
- No Stripe or other live gateway yet; only the manual adapter.
- Locked-feature upgrade previews and staff role visibility are not decided yet.
