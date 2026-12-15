# Changelog

All notable changes to WaallooW are listed here, newest first.

## [0.0.2] - 2026-12-15

- Fix Hostinger build failure (ECONNREFUSED 127.0.0.1 in Turbopack): `next.config.ts` now sets `experimental.turbopackPluginRuntimeStrategy: "workerThreads"`, so the `@tailwindcss/turbopack` PostCSS loader and the `@puckeditor/core` CSS run in worker threads instead of child processes that need loopback TCP.
- Master admin sidebar now shows the app version (`v0.0.2`) at the bottom, read from `package.json` so `update_version.py` keeps it current.

## [0.0.1] - 2026-12-15

- WaallooW is Born: Next.js 16 platform core with tenant-scoped data layer, Better Auth (email + password, two-factor, admin), Master admin area, host-to-tenant resolution, payments foundations, per-tenant config, and the first sellable modules (BackScreen, CreativeStudio).
- Clean first push: `.gitignore` fixed so `src/core/storage/` is included and local files (env, logs, patch backups, stray test file) are not.
