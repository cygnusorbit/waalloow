import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import type { MySql2Database } from "drizzle-orm/mysql2";
import { redirects } from "../db/schema.ts";
import { scoped } from "../db/scoped.ts";

type Db = MySql2Database<Record<string, unknown>>;
export class RedirectError extends Error {}

export const MAX_REDIRECTS = 200;
/** Paths that already belong to the app. A redirect there would never run, so it is refused with a clear message. */
const RESERVED = ["/admin", "/app", "/api", "/_next", "/login", "/signup", "/start", "/welcome", "/pricing", "/free-backgrounds", "/p", "/privacy", "/terms", "/cookies", "/generated-content-terms", "/unsubscribe", "/brand", "/tenant", "/robots.txt", "/sitemap.xml", "/favicon.ico"];

export const isReservedPath = (p: string): boolean => RESERVED.some((r) => p === r || p.startsWith(`${r}/`));

export const validateRedirect = (raw: { fromPath: string; toUrl: string; permanent: boolean }) => {
  const fromPath = raw.fromPath.trim();
  const toUrl = raw.toUrl.trim();
  if (!/^\/[^\s?#]*$/.test(fromPath) || fromPath.startsWith("//") || fromPath.length > 255 || fromPath === "/") throw new RedirectError("The old address is a path on this site such as /old-page, with no spaces, ? or #.");
  if (isReservedPath(fromPath)) throw new RedirectError("That address is already used by the site, so a redirect from it would never run.");
  if (!(toUrl.startsWith("https://") || (toUrl.startsWith("/") && !toUrl.startsWith("//"))) || /\s/.test(toUrl) || toUrl.length > 500) throw new RedirectError("The new address must start with https:// or /.");
  if (toUrl === fromPath) throw new RedirectError("The new address must be different from the old one.");
  return { fromPath, toUrl, permanent: raw.permanent };
};

export const listRedirects = (db: Db, tenantId: string) => scoped(db, { tenantId }).select(redirects);

export const addRedirect = async (db: Db, tenantId: string, input: ReturnType<typeof validateRedirect>): Promise<void> => {
  if ((await listRedirects(db, tenantId)).length >= MAX_REDIRECTS) throw new RedirectError(`At most ${MAX_REDIRECTS} redirects.`);
  try {
    await scoped(db, { tenantId }).insert(redirects, { id: randomUUID(), ...input });
  } catch (e) {
    const err = e as { code?: string; errno?: number; cause?: { code?: string } };
    if (err?.code === "ER_DUP_ENTRY" || err?.errno === 1062 || err?.cause?.code === "ER_DUP_ENTRY") throw new RedirectError("There is already a redirect from that address.");
    throw e;
  }
};

export const removeRedirect = (db: Db, tenantId: string, id: string) => scoped(db, { tenantId }).remove(redirects, eq(redirects.id, id));

/** Where an old address should go, or null. Query strings are ignored. */
export const resolveRedirect = async (db: Db, tenantId: string, path: string): Promise<{ to: string; status: 301 | 302 } | null> => {
  const clean = path.length > 1 ? path.replace(/\/+$/, "") : path;
  const [r] = await scoped(db, { tenantId }).select(redirects, eq(redirects.fromPath, clean)).limit(1);
  return r ? { to: r.toUrl, status: r.permanent ? 301 : 302 } : null;
};
