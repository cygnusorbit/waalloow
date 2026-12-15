# Changelog

All notable changes to WaallooW are listed here, newest first.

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
