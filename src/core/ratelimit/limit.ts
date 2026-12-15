import { createHash } from "node:crypto";
import { and, eq, lt, sql } from "drizzle-orm";
import type { MySql2Database } from "drizzle-orm/mysql2";
import { rateLimits } from "../db/schema.ts";
import { scoped } from "../db/scoped.ts";

type Db = MySql2Database<Record<string, unknown>>;

/** The longest window a limit may use. Counters older than two of these are deleted. */
export const MAX_WINDOW_MS = 86_400_000;

/** What is stored instead of the key (an email, an IP address, a user id): a hash, so the table holds nothing readable. */
export const hashBucket = (key: string): string => createHash("sha256").update(key).digest("hex");

/** Deletes this tenant's counters that are too old to matter. */
export const pruneRateLimits = async (db: Db, tenantId: string, now: number = Date.now()): Promise<void> => {
  await scoped(db, { tenantId }).remove(rateLimits, lt(rateLimits.windowStart, now - 2 * MAX_WINDOW_MS));
};

/**
 * Counts one attempt for `key` and says whether it is over the limit: `max` attempts are allowed per window, the next one is limited.
 * The counter is a fixed window kept in the database, so it survives restarts and is shared by every server process.
 * The increment is one atomic statement, so parallel requests cannot slip past the limit. At a window edge a person can use
 * up to twice `max` across the two windows.
 */
export const hitRateLimit = async (
  db: Db,
  tenantId: string,
  key: string,
  max: number,
  windowMs: number,
  opts: { now?: number; random?: () => number } = {},
): Promise<{ limited: boolean; hits: number; resetsAt: Date }> => {
  if (!Number.isInteger(windowMs) || windowMs <= 0 || windowMs > MAX_WINDOW_MS) throw new Error(`A rate limit window must be 1 ms to ${MAX_WINDOW_MS} ms.`);
  const now = opts.now ?? Date.now();
  const bucket = hashBucket(key);
  const windowStart = Math.floor(now / windowMs) * windowMs;
  const tenant = scoped(db, { tenantId });
  await tenant.insert(rateLimits, { bucket, windowStart, hits: 1 }).onDuplicateKeyUpdate({ set: { hits: sql`${rateLimits.hits} + 1` } });
  const [row] = await tenant.select(rateLimits, and(eq(rateLimits.bucket, bucket), eq(rateLimits.windowStart, windowStart)));
  if (!row) throw new Error("The rate limit counter was not saved.");
  if ((opts.random ?? Math.random)() < 0.02) await pruneRateLimits(db, tenantId, now);
  return { limited: row.hits > max, hits: row.hits, resetsAt: new Date(windowStart + windowMs) };
};
