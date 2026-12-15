import { createHash } from "node:crypto";
import { eq, lt } from "drizzle-orm";
import type { MySql2Database } from "drizzle-orm/mysql2";
import { bsPendingStarts } from "../../core/db/schema.ts";
import { scoped } from "../../core/db/scoped.ts";

type Db = MySql2Database<Record<string, unknown>>;

/** How long the wizard answers wait for the emailed link to be opened. */
export const PENDING_TTL_MS = 24 * 3_600_000;
/** The largest logo the wizard accepts (same limit as the create form). */
export const MAX_LOGO_BYTES = 2 * 1024 * 1024;

export type PendingStart = { siteUrl: string | null; brandName: string; brandColor: string; style: string; logo: Buffer | null };

/** The table is keyed by a hash of the address, so no readable email is kept there. */
export const emailKey = (email: string): string => createHash("sha256").update(email.trim().toLowerCase()).digest("hex");

/** Keeps the wizard answers for this address (a second save replaces the first) and deletes this tenant's expired ones. */
export const savePendingStart = async (db: Db, tenantId: string, email: string, start: PendingStart, now: number = Date.now()): Promise<void> => {
  const s = scoped(db, { tenantId });
  await s.remove(bsPendingStarts, lt(bsPendingStarts.createdAt, new Date(now - PENDING_TTL_MS)));
  const values = {
    emailHash: emailKey(email),
    siteUrl: start.siteUrl,
    brandName: start.brandName,
    brandColor: start.brandColor,
    style: start.style,
    logoB64: start.logo ? start.logo.toString("base64") : null,
    createdAt: new Date(now),
  };
  await s.insert(bsPendingStarts, values).onDuplicateKeyUpdate({
    set: { siteUrl: values.siteUrl, brandName: values.brandName, brandColor: values.brandColor, style: values.style, logoB64: values.logoB64, createdAt: values.createdAt },
  });
};

/** Hands the saved answers over exactly once (they are deleted), or null when there are none, they expired, or a parallel request took them. */
export const takePendingStart = async (db: Db, tenantId: string, email: string, now: number = Date.now()): Promise<PendingStart | null> => {
  const s = scoped(db, { tenantId });
  const key = emailKey(email);
  const [row] = await s.select(bsPendingStarts, eq(bsPendingStarts.emailHash, key)).limit(1);
  if (!row) return null;
  const [res] = await s.remove(bsPendingStarts, eq(bsPendingStarts.emailHash, key));
  if (res.affectedRows !== 1) return null;
  if (now - row.createdAt.getTime() > PENDING_TTL_MS) return null;
  return { siteUrl: row.siteUrl, brandName: row.brandName, brandColor: row.brandColor, style: row.style, logo: row.logoB64 ? Buffer.from(row.logoB64, "base64") : null };
};
