# Changelog

All notable changes to WaallooW are listed here, newest first.

## [0.0.16] - 2026-12-16

- **Stage 3: AI and email.** **AI providers and cost** (`/admin/ai-providers`, menu group Integrations; `src/core/ai/usage.ts`, `actions.ts`, `src/components/ai-forms.tsx`): every backdrop image, loop video and setup assistant call is logged in the new `ai_usage` table with its cost; the Master picks the active image provider (among those the server has, default is the server setting), sets what each call costs and a monthly budget (empty means no limit). When the budget would be passed, new generations are refused before they start and no credits are taken. Wired into `src/modules/backscreen/service.ts`, `loop.ts`, `assist-action.ts` and `src/app/app/backscreen/demo/route.ts`; provider list in `src/core/ai/image-provider.ts`.
- **Email templates** (`/admin/email-templates`, menu group Marketing; `src/core/email/templates.ts`, `stage3-actions.ts`, `src/components/email-admin-forms.tsx`): editable subject and text for the sign-in link, the backdrop delivery email and the payment failed email, with Preview (sample values) and Reset to default. `{{link}}` is required and unknown placeholders are refused; values are escaped in the HTML version. Used by `src/core/auth/index.ts`, `src/modules/backscreen/service.ts`, `src/app/api/webhooks/stripe/[tenantId]/route.ts`, `src/core/email/send.ts`, `src/core/subscriptions/dunning.ts`. The test email stays fixed.
- **Consent log and suppression** (`/admin/consent-log`, menu group Marketing; `src/core/email/suppression.ts`): consent log (status, wording shown, source, asked/confirmed/unsubscribed dates, CSV export) and a suppression list (Add address, Remove) in the new `email_suppressions` table. Marketing is never sent to a listed address; sign-in links and receipts skip only bounced or complaint addresses. New `canSendMarketing` check for future campaigns.
- **Bounce handling**: when the mail server permanently refuses a recipient at send time (5xx at RCPT TO, or 5.1.x, not 552), the address is added to the suppression list as a bounce. Applied in `resolveMailer` and `resolveMailerWithSource` (`src/core/email/settings.ts`). Late bounces that come back by email are not handled yet.
- **Check domain** on `/admin/smtp-sender` (`src/core/email/dns-check.ts`): looks up SPF, DKIM (selector typed by the Master) and DMARC for the sending domain and says what is missing. Read only.
- Database: migration `0011_stage3_ai_email.sql` (`ai_usage`, `email_suppressions`). Run `python3 .patch-backups/migrate_live.py` before the live site uses this release.
- Tests: 164 pass, including `usage.test.ts`, `stage3.test.ts` and a real-database test (`stage3.integration.test.ts`).

## [0.0.15] - 2026-12-16

- **Stage 2: money and legal.** **Invoices** (`src/core/billing/invoices.ts`, `invoice-html.ts`, `/app/invoices`, `/app/invoices/[id]/file`): one numbered invoice per paid order, printable or downloadable, void after a refund. **Payment method** page (`/app/payment-method`, Stripe customer portal via `createPortalSession` in `src/core/payments/stripe.ts`). **Refunds and coupons** admin page (`/admin/refunds-coupons`, `src/core/billing/refunds.ts`, `coupons.ts`, `actions.ts`, `src/components/billing-forms.tsx`): refund an order (credits taken back up to the remaining balance), coupon codes for credit packs (`src/core/payments/credit-packs.ts`, coupon box on `/app/credits`). **Failed payments**: `invoice.payment_failed` starts a grace period (days set on `/admin/payments`, `src/core/billing/settings.ts`); plan stays on through the grace period, customer is emailed (`src/core/subscriptions/dunning.ts`), a good renewal restores it (`src/core/subscriptions/service.ts`, `webhook.ts`, `src/app/api/webhooks/stripe/[tenantId]/route.ts`).
- **Legal pages and cookie notice**: `/admin/legal-pages`, public `/privacy`, `/terms`, `/cookies`, footer links and a cookie notice (`src/core/site/legal-pages.ts`, `src/components/cookie-notice.tsx`, `legal-page.tsx`, `site-shell.tsx`). Unchanged starter wording stays starter when another page is saved.
- **SEO and redirects**: `/admin/seo` (site title, description, share image, search listing switch, favicon and logo upload, 301/302 redirects), `/robots.txt`, `/sitemap.xml`, `/brand/[kind]`, redirects through a fallback rewrite in `next.config.ts` to `src/app/api/site-redirect/[...path]`, styled `not-found.tsx`, `error.tsx`, `global-error.tsx`, title and favicon from settings in `src/app/layout.tsx` (rendered per request).
- **Locale**: money and dates follow the General settings language and time zone (`src/core/settings/locale.ts`) on the admin Orders, Customers, Subscriptions, Credits pages and My plan.
- **Fix** (from 0.0.14): the customer Credits page showed the fixed loop cost instead of the saved credit cost (`src/app/app/credits/page.tsx`).
- Database: migration `0010_billing_and_site.sql` (coupons, redirects, invoice numbers, order coupon and discount, payment reference, past-due and customer reference on subscriptions). Run `python3 .patch-backups/migrate_live.py` before the live site uses this release.
- Tests: 150 pass, including new unit tests (`billing.test.ts`, `site.test.ts`, Stripe cases) and a real-database test (`billing.integration.test.ts`).

## [0.0.14] - 2026-12-15

- **Stage 1: people and credits.** **Credit costs** on `/admin/credits` (`src/core/payments/credit-costs.ts`, `credit-cost-actions.ts`, `src/components/credit-costs-form.tsx`): what each action costs in credits is now a saved setting (first row: BackScreen loop video, default 5); `src/modules/backscreen/loop.ts` and the backdrop page read it. **All customers** (`/admin/customers`, menu group People): search, credits and backdrop counts, Suspend and Allow sign-in (suspending ends sessions), and **View as customer** (Better Auth impersonation) with a red banner and a Stop viewing button in `src/app/app/layout.tsx`, audit entries `impersonate.start` and `impersonate.stop`, and account changes refused while viewing. **Staff and roles** (`/admin/staff`): change a person's tenant role (owner, admin, staff, member); nobody changes their own role and the last owner cannot be demoted. **Account settings** for customers (`/app/account`): Profile name, Sign out of all other devices, Unsubscribe from marketing emails, Download my data (JSON, `/app/account/export`) and Delete my account (removes backdrops, files, credits and sign-in; orders and invoices stay; the address stays on the do-not-email list). New `removeFolder` on file storage. Files: `src/core/customers/`, `src/core/account/`, `src/app/admin/customers`, `src/app/admin/staff`, `src/app/app/account`. Tests: `credit-costs.test.ts`, `people.integration.test.ts`, loop test charges the saved cost. No migration.

## [0.0.13] - 2026-12-15

- **Platform settings** admin page (Master only, menu group System, `/admin/platform-settings`; files in `src/core/settings/`, `src/components/platform-settings-forms.tsx`, `src/app/admin/platform-settings/page.tsx`). **General** edits the business details in the existing `tenant_settings` table (business and legal name, contact email, country, region, tax or VAT ID, currency, time zone, language, prices include or exclude tax, invoice prefix) and lists the addresses that open the site; the business name now shows in the site header and footer and the contact email as a footer Contact link. **Legal and consent text**: the marketing consent wording (saved in `tenant_settings.extra`, no new table) is now used by the sign-up wizard, the sign-up page and the saved consent record, plus optional Privacy policy and Terms links on the last wizard step. **Security**: the four rate limit numbers (sign-up emails per address and per IP address per hour, website scans per IP address and per person per minute) are now settings read by `signup-link.ts`, `start-action.ts` and `actions.ts`, with the old numbers as defaults; **CAPTCHA** provider, site key and secret key are stored (secret encrypted, new `captcha` config namespace) but CAPTCHA is not enforced yet. Every save is audit-logged without secrets. Tests: `platform-settings.test.ts`, `platform-settings.integration.test.ts`. No migration.

## [0.0.12] - 2026-12-15

- **Hero website box and 3-step wizard** (plan sections 2 and 5). The home page (`src/app/page.tsx`) now has a website field with the button "Get your free sample", which opens the wizard at `/start` (`src/app/start/page.tsx`, `src/components/start-wizard.tsx`). Step 1: website scan (`Scan`), logo upload, or "Continue without logo". Step 2: room style with "Skip". Step 3: email, a separate unticked marketing switch, and the button "Create my backdrop". The email is asked before anything is generated: the answers are kept for 24 hours in the new table `bs_pending_starts` (migration; keyed by a hash of the email, deleted when used or expired) and the backdrop is made when the emailed link is opened (`src/app/welcome/route.ts`). New: `src/modules/backscreen/pending-start.ts`, `start-action.ts` (wizard submit and a public website scan limited to 10 a minute per IP address), `scan.ts` (shared scan), `signup-link.ts` (shared sign-in email step with the database rate limits). `signup-action.ts` and `actions.ts` now use them. Pricing and Free backgrounds sample buttons go to `/start`. Tests: `pending-start.test.ts`, `pending-start.integration.test.ts`.
- **Slide switches instead of checkboxes** (rule 11): the sign-up marketing consent (`magic-link-form.tsx`), and the admin forms `ghl-form.tsx`, `theme-form.tsx`, `notice-form.tsx`, `stripe-form.tsx` now use the `ToggleSwitch` component.

## [0.0.11] - 2026-12-15

- **Rate limits now live in the database**, not in memory, so they survive Hostinger stopping the app and are shared by every server process. New table `rate_limits` (migration generated with drizzle-kit; fixed-window counters read and written through `scoped()`; the key is stored as a SHA-256 hash, so no email or IP address is kept) and new `src/core/ratelimit/limit.ts` (`hitRateLimit`, `pruneRateLimits`). The two in-memory limiters now use it with the same limits: the sign-up email link (5 per email and 30 per IP address per hour, `src/modules/backscreen/signup-action.ts`) and the website scan (10 per minute per person, `src/modules/backscreen/actions.ts`). Old counters are deleted automatically. Tests: `limit.test.ts`, `limit.integration.test.ts`. CAPTCHA is not part of this release; it comes after the production domain is chosen.

## [0.0.10] - 2026-12-15

- The **Connect to Gmail** button on the SMTP and sender admin page (`/admin/smtp-sender`) is now always visible. Before the Client ID and Client secret are saved it is greyed out with the line "Save the Client ID and Client secret first."; it was hidden before, so it looked missing. Changed `src/components/gmail-connect-form.tsx`.

## [0.0.9] - 2026-12-15

- **Connect to Gmail** on the SMTP and sender admin page (`/admin/smtp-sender`): save a Google Cloud OAuth client (Client ID and Client secret), click Connect to Gmail, approve on Google's screen, and mail is sent through the Gmail API with no app password. Shows Connected as the address, with Disconnect (revokes the permission at Google). A test email goes to the Master after connecting. The refresh token and client secret are saved encrypted (config namespace `email_google`) and the audit log records connect, disconnect and client changes without secrets. At each level a connected Gmail account wins over saved SMTP settings; then the platform, then the `SMTP_*` variables. Files: new `src/core/email/google.ts`, `google-actions.ts`, `src/components/gmail-connect-form.tsx`, `src/app/admin/smtp-sender/connect/route.ts`, `callback/route.ts`; changed `src/core/email/settings.ts` (`resolveMailerWithSource`, `composeTestEmail`), `src/core/config/tenant-config.ts` (secret namespace), `src/app/admin/smtp-sender/page.tsx`. Tests: `google.test.ts`, `google.integration.test.ts`.

## [0.0.8] - 2026-12-15

- New admin page **SMTP and sender** (Master only, menu group Integrations, `/admin/smtp-sender`): enter the mailbox (host, port, secure-connection slide switch, username, password, sender name and address) and send a test email. Saved encrypted in `tenant_config` (namespace `email`), logged in the audit log without secrets. Mail is sent with this tenant's saved settings, then the platform's, then the `SMTP_*` variables (plan 3a item 10). Files: new `src/core/email/settings.ts`, `actions.ts`, `src/components/smtp-sender-form.tsx`, `src/app/admin/smtp-sender/page.tsx`; changed `src/core/auth/index.ts` (sign-up link), `src/modules/backscreen/deps.ts` and `service.ts` (delivery email, new `getMailer`), `src/core/modules/core.ts` (menu), `src/core/email/send.ts` (connection timeouts so a wrong host cannot hang a page). Tests: `settings.test.ts`, `settings.integration.test.ts`.
- Email set-up: `.env.example` now lists `SMTP_SECURE`; the README Hostinger steps say which variables turn email on and what stays off without them. New `src/core/email/smtp-env.test.ts` (4 tests for `smtpFromEnv`: off without a host, defaults, port 465 with TLS, empty login).

## [0.0.7] - 2026-12-15

- Sign-in form: new "Remember me" slide switch (on by default). On keeps the 7-day session; off ends the session when the browser closes (Better Auth `rememberMe`). Files: `src/components/login-form.tsx`, new reusable `src/components/toggle-switch.tsx` (native checkbox with `role="switch"`, keyboard and screen-reader friendly, no motion with reduced-motion). The magic-link sign-in is unchanged.
- README: Auth bullet mentions the switch.

## [0.0.6] - 2026-12-15

- Database errors now log their real cause. Drizzle only reports "Failed query", so the Hostinger runtime log never showed why a query failed. New `src/core/db/describe-db-error.ts` (with tests in `describe-db-error.test.ts`) builds a one-line, secret-free summary (code, errno, sqlState, address, port, message; never SQL or values), and `src/core/db/client.ts` logs it as `[db] query failed: ...` for `query`, `execute` and `getConnection`.
- README: Hostinger section now says to replace only the host inside the full `DATABASE_URL` (a value that is only `127.0.0.1` fails the build with "not a valid URL"), and how to read the new `[db]` log lines.

## [0.0.5] - 2026-12-15

- README: new "Deploying to Hostinger (dev test site)" section: environment variables, `DATABASE_URL` format and encoding, why `#` placeholders break the app, the `workerThreads` build setting, and the one-time `db:migrate` and `db:seed` steps.
- Moved the four Mac launcher scripts (`Start WaallooW.command`, `Run WaallooW check.command`, `Probe Docker.command`, `Restart Docker and run check.command`) from the project root into `.patch-backups/` (not tracked by git); each now changes to the project root first. No app code change.
- README now has a "Changelog" section (latest 5 entries, between markers) and a link to `CHANGELOG.md` at the top. New `.patch-backups/sync_readme_changelog.py` is run by `.patch-backups/update_version.py` on every release, so the README copy updates itself.

## [0.0.4] - 2026-12-15

- Fix Hostinger build failure `ERR_INVALID_URL` when `AI_MCP_URL` holds a placeholder such as `#`: new `src/core/ai/mcp-url.ts` (`readMcpUrl`) is used by `src/core/ai/mcp-provider.ts` and `src/core/ai/mcp-extras.ts`. An unusable value now switches the optional AI server off with a warning instead of crashing the build and every request that builds the app dependencies. `http` on a public host still throws. Tests in `src/core/ai/mcp-url.test.ts`.

## [0.0.3] - 2026-12-15

- Database client now checks `DATABASE_URL` and fails with a clear message (what to enter: `mysql://USER:PASSWORD@HOST:3306/DB_NAME`) instead of `ERR_INVALID_URL`. Cause of the failed Hostinger build: the variable held only a host name. New `src/core/db/database-url.ts` with tests.

## [0.0.2] - 2026-12-15

- Fix Hostinger build failure (ECONNREFUSED 127.0.0.1 in Turbopack): `next.config.ts` now sets `experimental.turbopackPluginRuntimeStrategy: "workerThreads"`, so the `@tailwindcss/turbopack` PostCSS loader and the `@puckeditor/core` CSS run in worker threads instead of child processes that need loopback TCP.
- Master admin sidebar now shows the app version (`v0.0.2`) at the bottom, read from `package.json` so `update_version.py` keeps it current.

## [0.0.1] - 2026-12-15

- WaallooW is Born: Next.js 16 platform core with tenant-scoped data layer, Better Auth (email + password, two-factor, admin), Master admin area, host-to-tenant resolution, payments foundations, per-tenant config, and the first sellable modules (BackScreen, CreativeStudio).
- Clean first push: `.gitignore` fixed so `src/core/storage/` is included and local files (env, logs, patch backups, stray test file) are not.
