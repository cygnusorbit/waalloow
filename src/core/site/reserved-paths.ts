/**
 * Paths that already belong to the app. A page address or a redirect on one of these would never run.
 * One list for the page address check (core/pages/safe.ts) and the redirect check (core/site/redirects.ts).
 * Add a path here when a new top-level route is created under src/app.
 */
/** Built-in public pages that a page-builder page may replace: a published builder page with one of these addresses is shown instead of the built-in page. */
export const BUILDER_PATHS = ["/pricing", "/free-backgrounds", "/privacy", "/terms", "/cookies", "/generated-content-terms", "/signup", "/start"];

export const RESERVED_PATHS = ["/admin", "/app", "/api", "/_next", "/login", "/signup", "/start", "/welcome", "/pricing", "/free-backgrounds", "/p", "/privacy", "/terms", "/cookies", "/generated-content-terms", "/unsubscribe", "/invite", "/share", "/brand", "/tenant", "/robots.txt", "/sitemap.xml", "/favicon.ico"];
