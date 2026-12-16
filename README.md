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

   **Every release that adds a table** (0.0.11 `rate_limits`, 0.0.12 `bs_pending_starts`, 0.0.15 `coupons`, `redirects`, invoice numbers, past-due columns, 0.0.16 `ai_usage`, `email_suppressions`, 0.0.17 `webhook_endpoints`, `webhook_deliveries`, `api_keys`, `jobs`, 0.0.18 `notification_rules`, `notification_events`, `ghl_inbound_events`, 0.0.19 `workspace_members`, `workspace_invites`, `workspace_brand_kits`, `staff_members`) needs the migrate step on the live database before the new code runs. Do not type the password into a command: run `python3 .patch-backups/migrate_live.py` from the project folder. It asks once for the host, database, user and a hidden password (and can save them in the git-ignored `.patch-backups/.live-db.env`), then runs `npm run db:migrate` and masks the password in its output.
   **Stripe set-up (0.0.15):** in the Stripe dashboard add the webhook events `checkout.session.completed`, `invoice.paid`, `invoice.payment_failed` and `customer.subscription.deleted`, and switch on the customer portal (Settings > Billing > Customer portal) so Payment method works. Refunds use the payment reference stored from the webhook; orders paid before 0.0.15 can only be refunded with "Already refunded in the payment provider" switched on.
4. Sign in at `/admin` with the Master email and password, then change the password and rotate any secret that was ever pasted into a chat or terminal history.
5. If a page shows an error, open Hostinger Runtime logs and look for `[db] ... failed: code=...`. `ER_ACCESS_DENIED_ERROR` means a wrong user, password or host; `ECONNREFUSED` or `ETIMEDOUT` means the host or port cannot be reached; `ER_NO_SUCH_TABLE` means `db:migrate` has not run.

## What Phase 1 contains

- Data layer: every tenant table is read and written through `scoped()` (src/core/db), so a tenant id is always applied.
- Auth: Better Auth with email + password (12+ characters), two-factor, and the admin plugin. The sign-in form has a "Remember me" slide switch (on by default; off ends the session when the browser closes). The Master is a user with role `admin` who is also owner/admin of the platform tenant (src/core/auth).
- Admin area `/admin` (the Master; a customer with an admin role sees only the part that role allows): dashboard, audit log, security (2FA set-up), platform settings (business details, consent wording and links, rate limits, CAPTCHA keys), all customers (search, suspend, view as customer with a banner), staff and roles (tenant roles, and admin roles editor, support and finance that open only part of `/admin`), workspaces (read-only list), credit costs, what each use costs us, a target margin with a margin check per action, and an on/off switch for each CreativeStudio tool (all on the Credits page), refunds and coupons (refund an order, coupon codes for credit packs, grace period for failed payments), legal pages (privacy policy, terms, cookie policy, generated content terms), moderation (blocked words and refused requests), SEO and redirects (site title, search listing, share image, favicon and logo, redirects), interface labels (the words on the shell controls), appearance defaults (the look everyone starts with), SMTP and sender (email settings, and a Check domain button for SPF, DKIM and DMARC), AI providers and cost (active image provider, vendor keys for OpenAI and fal.ai stored encrypted, cost per generation, monthly budget, usage by month), email templates (sign-in link, backdrop delivery, payment failed), and a consent log with a suppression list (bounced and unsubscribed addresses never get marketing), feature flags and maintenance, module registry, webhooks, API keys (read-only API at `/api/v1`), job queue, backups and health (`/api/health`), and tenants with a contract record. The Dashboard (revenue, usage and AI cost for 7, 30 or 90 days, with alerts), Live activity and Alerts are in the Overview group; Upgrade notifications (rules shown as a banner in `/app`), In-app banners, Funnel redirects and A/B tests are in the Engagement group. On the GoHighLevel page, Inbound webhooks lets GoHighLevel send unsubscribes to `/api/ghl/inbound` (signed with `x-waalloow-signature`, secret made on that page). Module settings lists the settings pages of each module. Customers on a plan with the entitlement `team.seats` get Members and roles, Invites and Brand kit in `/app` (seats = its limit; no limit means unlimited); the brand kit fills in and can lock the color and styles of Create backdrop. Platform settings also hold backdrop retention and free tries per day. For the job queue set `JOBS_RUN_TOKEN` (16+ characters) in the Hostinger environment form and add a cron job that calls `/api/jobs/run` with `Authorization: Bearer <token>`; without it that address returns 404. Customers have Account settings at `/app/account` (profile, sign out other devices, unsubscribe, download or delete their data), Invoices at `/app/invoices` (print or download) and Payment method at `/app/payment-method` (Stripe customer portal). Public pages `/privacy`, `/terms`, `/cookies`, `/generated-content-terms` show the Master's legal text (starter wording until edited; have a lawyer review it), with a cookie notice (Accept or Decline), `/robots.txt` and `/sitemap.xml`. The menu is built from module manifests and the saved `menu_order`.
- Tenancy: host to tenant resolution (verified domains only, suspended tenants never resolve), entitlement chain (platform, parent ceiling, plan, module switches).
- Payments foundations: gateway adapter interface plus a manual adapter, price/order/payment/invoice tables, one credits ledger with idempotency and no-overdraft spending, tax maths. Stripe and the other gateways come in phase 4.
- CreativeStudio (batches A and B, and from batch C Design poster, Brand mockup, Logo designer and Headshots): Studio home, My Files and thirteen image tools under `/app/creativestudio`: Generate image, Headshots, Logo designer, Design poster, Edit photo, Restyle, Expand image, Enhance, Remove background, Brand mockup, Upscale, Crop, Vectorize. Files are in the `cs_assets` table and the storage folder `cs/`; every tool except Crop costs credits the Master can edit, and each tool can be switched off, on the Credits page. The first five use the image provider chosen on AI providers and cost (the mock returns placeholder pictures until OpenAI or fal.ai is switched on). Design poster sets its text with the bundled Inter font in `assets/fonts/` (SIL Open Font License 1.1, licence file beside it), so no system font is needed on the server. Logo designer asks the provider for one icon, traces it and sets the name as outlines with `opentype.js`; typed words in all tools are checked against the Master's blocked words (admin Moderation page), and a person accepts the Generated content terms once before their first logo. Headshots sends an uploaded selfie to the image provider for one run and never saves it (only the finished headshot goes to My Files); a person accepts a photo notice once and confirms the photo is theirs (or permitted) and the person is 18 or older on every run. Needs the `imagetracerjs` and `opentype.js` packages (`npm install`) and migration 0015.
- Per-tenant config (theme, email, GHL) stored by namespace, secrets encrypted with `SECRETS_KEY`.
- Look and feel: `/admin` and `/app` share one shell (`src/components/shell/`, parts in `src/components/ui/`, colours as tokens in `src/app/globals.css`, font Public Sans under the SIL Open Font License, icons Tabler Icons under the MIT licence). Themes (Classic, Ocean, Forest, Sunset, Violet, Sharp, Semi-dark) set the accent, corner style and side menu colour of `/app`; Semi-dark has the dark menu. `/admin` keeps a fixed purple semi-dark look. Each person can open the Customizer (round settings button at the page edge) to choose light, dark or system, a Bordered skin, a dark or light side menu, a collapsed menu, the navbar type, content width, right to left and a main colour; the choice is kept in a browser cookie (`wl_shell`). The Master sets the starting look on the Appearance defaults page and can rename every word of these controls on the Interface labels page.
- Seed: `npm run db:seed` creates the platform tenant, starter plans (placeholders) and the Master account.

## Commands

`npm test` (unit tests, plus real-MySQL tests when `DATABASE_URL` is set), `npm run typecheck`, `npm run lint`, `npm run build`, `npm run db:generate`, `npm run db:migrate`, `npm run db:seed`. `node scripts/licence-check.mjs` checks the licences of production dependencies (add `--notices` to rewrite `THIRD_PARTY_NOTICES.md`); the same check runs in GitHub Actions (`.github/workflows/licences.yml`).

## Changelog

<!-- changelog:start -->
<!-- Generated from CHANGELOG.md by .patch-backups/sync_readme_changelog.py. Do not edit between these markers. -->

Latest release: **0.0.31**. Full history: [CHANGELOG.md](CHANGELOG.md).

### [0.0.31] - 2026-12-16

- **Record for 0.0.30, which was pushed without these notes.** The 0.0.30 push also carried the `/pricing` card restyle (`src/app/pricing/page.tsx`, patch `patch_0_0_30_pricing_cards.py`: plan, backdrop and credit cards use the shared card look, no new wording). The Mac check on that code passed on 2026-12-16 19:57: docker, migrate, seed, typecheck, licence check, lint, tests, `next build` and the sign-in smoke test.
- Still not done: the `/pricing` monthly and annual switch and a Popular badge (names not in plan 3b), the `/start` wizard look, legal pages in the FAQ style, per-page migration of the other list and settings pages.
- No code change, no migration, no new package, no new environment variable.

### [0.0.30] - 2026-12-16

- **Menus regrouped in the plan's order** (`src/core/modules/core.ts`, `src/app/app/layout.tsx`, `src/modules/*/manifest.ts`, `src/components/shell/shell.tsx`, patch `patch_0_0_30_menu.py`). Admin groups are now Overview, People, Commerce, Email, Engagement, Content, Modules, Integrations, System (plan 14a), each item in the plan's order; Security (2FA) is Security, Menu order is Menu and module order, Email opt-ins is Subscribers, Orders is Orders and invoices, Credits is Add-ons and credits, Plans is Plans and pricing, and Payments sits under Integrations. Customer menu: BackScreen and CreativeStudio (names with capitals), then Brand kit, Team, Billing (Plan and upgrade, Invoices, Payment method, Credits and add-ons) and Account settings. Item keys did not change, so roles and saved order still work.
- **Shared page parts** (`src/components/ui/`, patch `patch_0_0_30_m1_components.py`): Card with CardHeader and CardBody, TableCard with Pagination, Avatar and PersonCell, Tabs, Field, FormGrid and FormActions.
- **Charts without a new package** (`src/components/ui/charts.tsx`): AreaSparkline, BarChart, RadialGauge, Donut, ProgressBar and ListRow, drawn as SVG with the shell tokens, so light, dark and the accent colour apply by themselves.
- **Dashboards with charts** (patch `patch_0_0_30_dashboards.py`): `/admin` has Earning reports (bars), New customers (area), Orders (donut), AI calls (gauge) and Credits (progress and list); `/app` has Backdrops by status and Your progress. `getDashboard` now returns `series` (7 equal slices of the period).
- **List page pattern** (`src/app/admin/customers/page.tsx`, patch `patch_0_0_30_customers_list.py`): four stat cards, one table card with search, avatar cells and status badges.
- **Page panels and table cards by one CSS block** (`src/app/globals.css`, patches `patch_0_0_30_m1_components.py` and `patch_0_0_30_page_panels_css.py`): every table inside a page is a card with row hover; `section.space-y-2/3` and `form.max-w-*` become cards. This restyles about 24 table pages and 28 sections without editing each.
- **Sign-in cover layout** (`src/components/auth-cover.tsx`, patch `patch_0_0_30_auth_cover.py`): `/login`, `/signup` and `/login/2fa` with a brand panel beside the form. **Account settings** (`/app/account`): header and a tab row of the four section names. **404**: large number.
- No migration, no new package, no new environment variable.
- Not verified: any browser look (the server was not running and the sign-in must be done by the person); dark mode and the Bordered skin on the new cards; Safari and Firefox; the mobile drawer.
- Not done: `/pricing` plan cards with the monthly and annual switch, the `/start` wizard look, legal pages in the FAQ style, per-page migration of the other list and settings pages (they get the shared table and panel look from CSS only), top-bar language, shortcuts and bell (no plan feature).

### [0.0.29] - 2026-12-16

- **Fix: the collapse button in the side menu looked dead** (`src/components/shell/shell.tsx`, `src/app/globals.css`, patch `patch_0_0_29_menu_toggle_hold.py`). A collapsed menu opens while the pointer is over it, and the button sits inside the menu, so after a click the menu stayed wide and only the page behind moved. Now, after the button collapses the menu, it stays collapsed until the pointer has left it once (`data-hold` on the side menu); the four collapsed-menu selectors in `globals.css` honour it.
- No migration, no new package, no new environment variable.
- Not verified: a browser check of the fix after a rebuild (tsc, eslint and the Tailwind compile are clean); the Customizer, dark mode and the Bordered skin on every page; Safari and Firefox; the mobile drawer.
- Tests: typecheck and lint clean; no test covers the menu hover.

### [0.0.28] - 2026-12-16

- **The shell now follows the measured reference look, with a Customizer.** The Vuexy demo (not licensed, so only measured, nothing copied) was used as a visual reference for sizes, colours, type and behaviour; every word on the new controls is an editable setting.
- **Font and icons.** Public Sans (SIL Open Font License 1.1, latin letters only, bundled in `src/app/fonts/`, licence beside it) for the shell; Tabler Icons (MIT, licence in `src/components/ui/TablerIcons-LICENSE.txt`) replace our own icons in `src/components/ui/icons.tsx`; new icons: search, sun, moon, close, circle, dot.
- **Shell measurements** (`shell.tsx`, `globals.css`): 260 px side menu, 38 px rows, group headings, gradient highlight on the current page, 56 px floating top bar, 15 px text, footer, shadows, 6 px corners.
- **Search box and Interface labels** (`shell-search.tsx`, `src/core/site/ui-labels.ts`, admin page "Interface labels", editor and Master): the top bar has a search over the menu (Ctrl or Cmd + K). Names the plan does not give are settings with plain default words, in three groups: Top bar and side menu, Buttons in the top bar, Customizer panel (38 labels). Saved per site under `extra.uiLabels`; only changed words are stored.
- **Components** (`src/components/ui/`): Button (38 px, 6 px corners, glow; small 13 px, 4 px corners), Badge (tinted, 4 px corners), Banner, PageHeader, StatCard, `auth-form-styles.ts` (login and forms), toggle switch knob. Inside the shell, form fields get one base look (38 px, 14 px sides) and tables one base look (13 px uppercase heads, 20 px cell sides) from `globals.css`.
- **Page sweep by tokens, not by editing about 500 class names.** Inside `.shell`, the old class names `neutral-*`, `red-*`, `amber-*`, `green-*` and `white` now read the shell tokens (`--color-neutral-50` and so on in `globals.css`), so every `/admin` and `/app` page follows the new colours and dark mode without a per-file edit. Text on a solid button or switch knob uses `--on-solid` so it stays white in dark mode.
- **Dark and light mode, and every Customizer setting** (`src/components/shell/shell-customizer.tsx`, `src/core/shell/prefs.ts`): Primary colour (five presets and a colour picker), Theme (Light, Dark, System), Skins (Default, Bordered), Semi dark, Menu (Expanded, Collapsed, opens on hover), Navbar type (Sticky, Static, Hidden), Content (Compact, Wide), Direction (Left to right, Right to left). Chosen with the round settings button at the page edge; a sun and moon button in the top bar and a menu collapse button in the brand row. Kept per browser in the cookie `wl_shell` (only what the person changed).
- **Appearance defaults** (admin page, editor and Master, `src/core/shell/prefs-store.ts`): the Master sets the look for everyone who has not chosen their own; saved under `extra.appearanceDefaults`; audit action `site.appearance-defaults.save`. Menu item "Appearance defaults" in group Marketing; editor role help text updated.
- **Right to left sweep** (`.patch-backups/patch_0_0_29_rtl_sweep.py`, 30 files, 229 class changes): physical `pr-`, `pl-`, `ml-`, `mr-`, `text-left`, `text-right` in `src/app/admin`, `src/app/app` and `src/components` became start and end classes (no change in left to right); the toggle switch knob now moves the right way in right to left. Tables and fields inside pages were already direction-aware.
- **Fix: a test deleted the real Master account** (`src/core/customers/people.integration.test.ts`, patch `patch_0_0_29_people_test_cleanup.py`). Its cleanup deleted users by name, and MySQL compares names without caring about capital letters, so "master" also matched the seeded Master (named "Master") and real customers named Bob or Alice. It now deletes only the ids it created. Found when the Mac check failed with "Master sign-in failed".
- **Fix: a job queued for "now" could be stored a fraction of a second late** (`src/core/jobs/jobs.ts` `enqueueJob`, patch `patch_0_0_29_job_runafter_floor.py`). The column keeps whole seconds and MySQL rounds a fraction up, so the job was not yet due on the next run and the test "job queue and cleanup" failed about half the time. The time is now floored to the second.
- `themes.ts`: new `accentVars` (also gives a lighter accent for dark mode when the accent is very dark).
- No migration, no new package (font and icons were copied from npm packages once), no new environment variable.
- Not verified: a browser look at the new screens after sign-in (the sign-in form cannot be filled by Claude); dark mode contrast on every page; the Bordered skin on every page; right to left on pages inside the shell (class names only); Safari and Firefox; the mobile drawer.
- Not in this release: the language, shortcuts and bell controls of the reference top bar (the plan has no such features); a `/tenant` shell; the font covers latin letters only.
- Tests: Mac check script run 2026-12-16: docker, migrate, seed, typecheck, licence check, lint, 249 tests (0 fail, real MySQL), build and the real sign-in smoke test all pass. New `prefs.test.ts` (5), `ui-labels.test.ts` (5).

### [0.0.27] - 2026-12-16

- **New look for `/admin` and `/app`** (semi-dark vertical menu, built from our own markup and the shared tokens; the Vuexy demo was only a visual reference, nothing was copied). New `Shell` (`src/components/shell/shell.tsx`) with a fixed 260 px side menu, a mobile drawer, collapsible groups, a Home or Dashboard link, a breadcrumb in the top bar and an avatar menu (`account-menu.tsx`). New shared parts in `src/components/ui/`: `icons.tsx`, `button.tsx`, `card.tsx`, `badge.tsx`, `banner.tsx`, `page-header.tsx`, `stat-card.tsx`. New colour, shadow and sidebar tokens in `src/app/globals.css`.
- **Pages moved to the new parts:** `src/app/admin/layout.tsx`, `src/app/admin/page.tsx` (Dashboard cards), `src/app/app/layout.tsx` (workspace switcher, credits, the four banners), `src/app/app/page.tsx` (Home), `src/components/sign-out-button.tsx` (optional `className`).
- **Semi-dark is a Theme** (`src/core/themes/themes.ts`). A theme now also has a side menu colour and a page tint (`sidebar`, `shellBg`); `themeVars` adds `--sidebar-bg`, `--sidebar-ink`, `--sidebar-strong`, `--sidebar-muted`, `--sidebar-hover`, `--sidebar-line`, `--sidebar-active`, `--sidebar-active-fg` and `--shell-bg`. Menu text colours are worked out from the menu colour, and the highlight and its text follow the theme accent (so "Use my own accent colour" colours it too). New theme "Semi-dark" (accent #7367f0, dark menu #2f3349); the other six keep a light menu and Classic stays the default. The Themes page preview (`theme-form.tsx`) shows the menu.
- `/admin` is not themed: it keeps the fixed purple semi-dark look (`.shell-admin`).
- No migration, no new package, no new environment variable.
- Not verified: a browser look at the new screens (the local server was running an old build); mobile drawer; Safari and Firefox; `/app` no longer uses the theme page background colour (it uses the new shell background).
- Not in this release: the search box and menu collapse button (names not in plan 3b), changing the remaining `neutral-*`, `red-*` and `amber-*` classes in about 100 files to tokens (next releases), a `/tenant` shell, dark mode.
- Tests: `themes.test.ts` extended (7 pass in the check run: dark menu gets light text, light menu gets dark text, custom accent follows to the highlight, bad colour ignored); typecheck and lint clean.
<!-- changelog:end -->

## Known gaps

- `/tenant` is hidden (404) until the tenant surface is built.
- The new shell and the dark look have not been checked by eye in any browser, on a phone, or on every page; right to left is done for the shell and by class names inside pages, but no page has been looked at. The shell font has latin letters only. Older screens follow the new colours through token remapping in `globals.css` (their class names are unchanged).
- No Stripe or other live gateway yet; only the manual adapter.
- CreativeStudio Upscale is a sharpening resize and Remove background only handles one flat background colour; real AI versions are not built yet.
- Locked-feature upgrade previews and staff role visibility are not decided yet.
- No CAPTCHA yet on the sign-up email step; it is planned after the production domain is chosen. Rate limits (sign-up email link, website scan) are stored in the database since 0.0.11, keyed by the first `x-forwarded-for` address, so the IP-address limit depends on the host proxy setting that header.
