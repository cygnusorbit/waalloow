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

   **Every release that adds a table** (0.0.11 `rate_limits`, 0.0.12 `bs_pending_starts`, 0.0.15 `coupons`, `redirects`, invoice numbers, past-due columns, 0.0.16 `ai_usage`, `email_suppressions`, 0.0.17 `webhook_endpoints`, `webhook_deliveries`, `api_keys`, `jobs`) needs the migrate step on the live database before the new code runs. Do not type the password into a command: run `python3 .patch-backups/migrate_live.py` from the project folder. It asks once for the host, database, user and a hidden password (and can save them in the git-ignored `.patch-backups/.live-db.env`), then runs `npm run db:migrate` and masks the password in its output.
   **Stripe set-up (0.0.15):** in the Stripe dashboard add the webhook events `checkout.session.completed`, `invoice.paid`, `invoice.payment_failed` and `customer.subscription.deleted`, and switch on the customer portal (Settings > Billing > Customer portal) so Payment method works. Refunds use the payment reference stored from the webhook; orders paid before 0.0.15 can only be refunded with "Already refunded in the payment provider" switched on.
4. Sign in at `/admin` with the Master email and password, then change the password and rotate any secret that was ever pasted into a chat or terminal history.
5. If a page shows an error, open Hostinger Runtime logs and look for `[db] ... failed: code=...`. `ER_ACCESS_DENIED_ERROR` means a wrong user, password or host; `ECONNREFUSED` or `ETIMEDOUT` means the host or port cannot be reached; `ER_NO_SUCH_TABLE` means `db:migrate` has not run.

## What Phase 1 contains

- Data layer: every tenant table is read and written through `scoped()` (src/core/db), so a tenant id is always applied.
- Auth: Better Auth with email + password (12+ characters), two-factor, and the admin plugin. The sign-in form has a "Remember me" slide switch (on by default; off ends the session when the browser closes). The Master is a user with role `admin` who is also owner/admin of the platform tenant (src/core/auth).
- Admin area `/admin` (Master only): dashboard, audit log, security (2FA set-up), platform settings (business details, consent wording and links, rate limits, CAPTCHA keys), all customers (search, suspend, view as customer with a banner), staff and roles, credit costs (on the Credits page), refunds and coupons (refund an order, coupon codes for credit packs, grace period for failed payments), legal pages (privacy policy, terms, cookie policy), SEO and redirects (site title, search listing, share image, favicon and logo, redirects), SMTP and sender (email settings, and a Check domain button for SPF, DKIM and DMARC), AI providers and cost (active image provider, cost per generation, monthly budget, usage by month), email templates (sign-in link, backdrop delivery, payment failed), and a consent log with a suppression list (bounced and unsubscribed addresses never get marketing), feature flags and maintenance, module registry, webhooks, API keys (read-only API at `/api/v1`), job queue, backups and health (`/api/health`), and tenants with a contract record. Platform settings also hold backdrop retention and free tries per day. For the job queue set `JOBS_RUN_TOKEN` (16+ characters) in the Hostinger environment form and add a cron job that calls `/api/jobs/run` with `Authorization: Bearer <token>`; without it that address returns 404. Customers have Account settings at `/app/account` (profile, sign out other devices, unsubscribe, download or delete their data), Invoices at `/app/invoices` (print or download) and Payment method at `/app/payment-method` (Stripe customer portal). Public pages `/privacy`, `/terms`, `/cookies` show the Master's legal text (starter wording until edited; have a lawyer review it), with a cookie notice (Accept or Decline), `/robots.txt` and `/sitemap.xml`. The menu is built from module manifests and the saved `menu_order`.
- Tenancy: host to tenant resolution (verified domains only, suspended tenants never resolve), entitlement chain (platform, parent ceiling, plan, module switches).
- Payments foundations: gateway adapter interface plus a manual adapter, price/order/payment/invoice tables, one credits ledger with idempotency and no-overdraft spending, tax maths. Stripe and the other gateways come in phase 4.
- Per-tenant config (theme, email, GHL) stored by namespace, secrets encrypted with `SECRETS_KEY`.
- Seed: `npm run db:seed` creates the platform tenant, starter plans (placeholders) and the Master account.

## Commands

`npm test` (unit tests, plus real-MySQL tests when `DATABASE_URL` is set), `npm run typecheck`, `npm run lint`, `npm run build`, `npm run db:generate`, `npm run db:migrate`, `npm run db:seed`.

## Changelog

<!-- changelog:start -->
<!-- Generated from CHANGELOG.md by .patch-backups/sync_readme_changelog.py. Do not edit between these markers. -->

Latest release: **0.0.17**. Full history: [CHANGELOG.md](CHANGELOG.md).

### [0.0.17] - 2026-12-16

- **Stage 4: developer and system.** **Feature flags and maintenance** (`/admin/feature-flags`, group System; `src/core/ops/ops.ts`, `stage4-actions.ts`): named on/off flags (Loop videos, Setup assistant) read by `src/modules/backscreen/loop.ts` and `assist-action.ts`, and a maintenance switch with a message. While on, the public pages (`src/components/site-shell.tsx`) and `/app` (`src/app/app/layout.tsx`) show it, customers cannot open their pages, and no AI call is made (`src/core/ai/usage.ts`); `/login` and `/admin` stay open for the Master.
- **Module registry** (`/admin/modules`, new group Modules; `src/core/tenants/modules.ts`): lists BackScreen and CreativeStudio and switches each on or off per tenant in `tenant_modules`, read through the same entitlement chain as the menus.
- **Webhooks** (`/admin/webhooks`, Integrations; `src/core/webhooks/webhooks.ts`): outgoing endpoints for backdrop created, order paid and plan changed (wired in `src/modules/backscreen/service.ts` and `src/core/subscriptions/service.ts`). https only, private and local addresses refused (checked again when sending), HMAC-SHA256 signature header, signing secret shown once, 5 attempts with 1, 5, 30 and 120 minute waits, delivery log. New tables `webhook_endpoints`, `webhook_deliveries`.
- **API keys and MCP** (`/admin/api-keys`, Integrations; `src/core/apikeys/`): keys shown once, stored as a SHA-256 hash, scopes, owner type and id, Revoke. Read-only routes `/api/v1/me`, `/api/v1/backdrops`, `/api/v1/orders`, 120 requests a minute per key. The MCP server itself is not built yet. New table `api_keys`.
- **Job queue** (`/admin/jobs`, System; `src/core/jobs/jobs.ts`, `src/app/api/jobs/run/route.ts`): `jobs` table, Run now, Retry and Cancel, retries with backoff. The runner address `/api/jobs/run` needs the `JOBS_RUN_TOKEN` environment variable (16+ characters) and a cron job on Hostinger; without it the address returns 404. First jobs: webhook retries and the daily cleanup of old free samples.
- **Backups and health** (`/admin/health`, System; `src/core/ops/health.ts`, `src/app/api/health/route.ts`): checks for database, migrations, file storage, email, job queue and webhooks, and a public `/api/health`. Backups themselves are Hostinger's; the page says so.
- **Backdrop retention (days)** and **Free tries per day** on Platform settings (`src/app/admin/platform-settings/page.tsx`): cleanup deletes only drafts and free samples older than the days set (0 keeps everything), never bought backdrops or ones waiting for payment. Free tries replaces the fixed 5 in `service.ts` and on `/pricing`.
- **Tenants and Create tenant** (`/admin/tenants`, `/admin/tenants/new`, `/admin/tenants/[id]`, People; `src/core/tenants/tenants.ts`): create a White Label or Enterprise tenant with settings, contract record (start, term, renewal, notes), optional domain (not verified) and first admin (owner now if the person has an account, otherwise kept on the tenant), edit the contract, Suspend and Reactivate.
- Database: migration `0012_stage4_developer_system.sql` (`webhook_endpoints`, `webhook_deliveries`, `api_keys`, `jobs`). Run `python3 .patch-backups/migrate_live.py` before the live site uses this release.
- Tests: 175 pass, including `stage4.test.ts` and a real-database test (`stage4.integration.test.ts`); browser check of every new page passed.

### [0.0.16] - 2026-12-16

- **Stage 3: AI and email.** **AI providers and cost** (`/admin/ai-providers`, menu group Integrations; `src/core/ai/usage.ts`, `actions.ts`, `src/components/ai-forms.tsx`): every backdrop image, loop video and setup assistant call is logged in the new `ai_usage` table with its cost; the Master picks the active image provider (among those the server has, default is the server setting), sets what each call costs and a monthly budget (empty means no limit). When the budget would be passed, new generations are refused before they start and no credits are taken. Wired into `src/modules/backscreen/service.ts`, `loop.ts`, `assist-action.ts` and `src/app/app/backscreen/demo/route.ts`; provider list in `src/core/ai/image-provider.ts`.
- **Email templates** (`/admin/email-templates`, menu group Marketing; `src/core/email/templates.ts`, `stage3-actions.ts`, `src/components/email-admin-forms.tsx`): editable subject and text for the sign-in link, the backdrop delivery email and the payment failed email, with Preview (sample values) and Reset to default. `{{link}}` is required and unknown placeholders are refused; values are escaped in the HTML version. Used by `src/core/auth/index.ts`, `src/modules/backscreen/service.ts`, `src/app/api/webhooks/stripe/[tenantId]/route.ts`, `src/core/email/send.ts`, `src/core/subscriptions/dunning.ts`. The test email stays fixed.
- **Consent log and suppression** (`/admin/consent-log`, menu group Marketing; `src/core/email/suppression.ts`): consent log (status, wording shown, source, asked/confirmed/unsubscribed dates, CSV export) and a suppression list (Add address, Remove) in the new `email_suppressions` table. Marketing is never sent to a listed address; sign-in links and receipts skip only bounced or complaint addresses. New `canSendMarketing` check for future campaigns.
- **Bounce handling**: when the mail server permanently refuses a recipient at send time (5xx at RCPT TO, or 5.1.x, not 552), the address is added to the suppression list as a bounce. Applied in `resolveMailer` and `resolveMailerWithSource` (`src/core/email/settings.ts`). Late bounces that come back by email are not handled yet.
- **Check domain** on `/admin/smtp-sender` (`src/core/email/dns-check.ts`): looks up SPF, DKIM (selector typed by the Master) and DMARC for the sending domain and says what is missing. Read only.
- Database: migration `0011_stage3_ai_email.sql` (`ai_usage`, `email_suppressions`). Run `python3 .patch-backups/migrate_live.py` before the live site uses this release.
- Tests: 164 pass, including `usage.test.ts`, `stage3.test.ts` and a real-database test (`stage3.integration.test.ts`).

### [0.0.15] - 2026-12-16

- **Stage 2: money and legal.** **Invoices** (`src/core/billing/invoices.ts`, `invoice-html.ts`, `/app/invoices`, `/app/invoices/[id]/file`): one numbered invoice per paid order, printable or downloadable, void after a refund. **Payment method** page (`/app/payment-method`, Stripe customer portal via `createPortalSession` in `src/core/payments/stripe.ts`). **Refunds and coupons** admin page (`/admin/refunds-coupons`, `src/core/billing/refunds.ts`, `coupons.ts`, `actions.ts`, `src/components/billing-forms.tsx`): refund an order (credits taken back up to the remaining balance), coupon codes for credit packs (`src/core/payments/credit-packs.ts`, coupon box on `/app/credits`). **Failed payments**: `invoice.payment_failed` starts a grace period (days set on `/admin/payments`, `src/core/billing/settings.ts`); plan stays on through the grace period, customer is emailed (`src/core/subscriptions/dunning.ts`), a good renewal restores it (`src/core/subscriptions/service.ts`, `webhook.ts`, `src/app/api/webhooks/stripe/[tenantId]/route.ts`).
- **Legal pages and cookie notice**: `/admin/legal-pages`, public `/privacy`, `/terms`, `/cookies`, footer links and a cookie notice (`src/core/site/legal-pages.ts`, `src/components/cookie-notice.tsx`, `legal-page.tsx`, `site-shell.tsx`). Unchanged starter wording stays starter when another page is saved.
- **SEO and redirects**: `/admin/seo` (site title, description, share image, search listing switch, favicon and logo upload, 301/302 redirects), `/robots.txt`, `/sitemap.xml`, `/brand/[kind]`, redirects through a fallback rewrite in `next.config.ts` to `src/app/api/site-redirect/[...path]`, styled `not-found.tsx`, `error.tsx`, `global-error.tsx`, title and favicon from settings in `src/app/layout.tsx` (rendered per request).
- **Locale**: money and dates follow the General settings language and time zone (`src/core/settings/locale.ts`) on the admin Orders, Customers, Subscriptions, Credits pages and My plan.
- **Fix** (from 0.0.14): the customer Credits page showed the fixed loop cost instead of the saved credit cost (`src/app/app/credits/page.tsx`).
- Database: migration `0010_billing_and_site.sql` (coupons, redirects, invoice numbers, order coupon and discount, payment reference, past-due and customer reference on subscriptions). Run `python3 .patch-backups/migrate_live.py` before the live site uses this release.
- Tests: 150 pass, including new unit tests (`billing.test.ts`, `site.test.ts`, Stripe cases) and a real-database test (`billing.integration.test.ts`).

### [0.0.14] - 2026-12-15

- **Stage 1: people and credits.** **Credit costs** on `/admin/credits` (`src/core/payments/credit-costs.ts`, `credit-cost-actions.ts`, `src/components/credit-costs-form.tsx`): what each action costs in credits is now a saved setting (first row: BackScreen loop video, default 5); `src/modules/backscreen/loop.ts` and the backdrop page read it. **All customers** (`/admin/customers`, menu group People): search, credits and backdrop counts, Suspend and Allow sign-in (suspending ends sessions), and **View as customer** (Better Auth impersonation) with a red banner and a Stop viewing button in `src/app/app/layout.tsx`, audit entries `impersonate.start` and `impersonate.stop`, and account changes refused while viewing. **Staff and roles** (`/admin/staff`): change a person's tenant role (owner, admin, staff, member); nobody changes their own role and the last owner cannot be demoted. **Account settings** for customers (`/app/account`): Profile name, Sign out of all other devices, Unsubscribe from marketing emails, Download my data (JSON, `/app/account/export`) and Delete my account (removes backdrops, files, credits and sign-in; orders and invoices stay; the address stays on the do-not-email list). New `removeFolder` on file storage. Files: `src/core/customers/`, `src/core/account/`, `src/app/admin/customers`, `src/app/admin/staff`, `src/app/app/account`. Tests: `credit-costs.test.ts`, `people.integration.test.ts`, loop test charges the saved cost. No migration.

### [0.0.13] - 2026-12-15

- **Platform settings** admin page (Master only, menu group System, `/admin/platform-settings`; files in `src/core/settings/`, `src/components/platform-settings-forms.tsx`, `src/app/admin/platform-settings/page.tsx`). **General** edits the business details in the existing `tenant_settings` table (business and legal name, contact email, country, region, tax or VAT ID, currency, time zone, language, prices include or exclude tax, invoice prefix) and lists the addresses that open the site; the business name now shows in the site header and footer and the contact email as a footer Contact link. **Legal and consent text**: the marketing consent wording (saved in `tenant_settings.extra`, no new table) is now used by the sign-up wizard, the sign-up page and the saved consent record, plus optional Privacy policy and Terms links on the last wizard step. **Security**: the four rate limit numbers (sign-up emails per address and per IP address per hour, website scans per IP address and per person per minute) are now settings read by `signup-link.ts`, `start-action.ts` and `actions.ts`, with the old numbers as defaults; **CAPTCHA** provider, site key and secret key are stored (secret encrypted, new `captcha` config namespace) but CAPTCHA is not enforced yet. Every save is audit-logged without secrets. Tests: `platform-settings.test.ts`, `platform-settings.integration.test.ts`. No migration.
<!-- changelog:end -->

## Known gaps

- `/tenant` is hidden (404) until the tenant surface is built.
- No Stripe or other live gateway yet; only the manual adapter.
- Locked-feature upgrade previews and staff role visibility are not decided yet.
- No CAPTCHA yet on the sign-up email step; it is planned after the production domain is chosen. Rate limits (sign-up email link, website scan) are stored in the database since 0.0.11, keyed by the first `x-forwarded-for` address, so the IP-address limit depends on the host proxy setting that header.
