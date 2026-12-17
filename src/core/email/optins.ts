import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { and, desc, eq, inArray, isNull } from "drizzle-orm";
import type { MySql2Database } from "drizzle-orm/mysql2";
import { emailOptins, mailingListMembers } from "../db/schema.ts";
import { scoped } from "../db/scoped.ts";
import { addOptinToLists, resolveListIds } from "./mailing-lists.ts";

type Db = MySql2Database<Record<string, unknown>>;

const b64 = (s: string) => Buffer.from(s, "utf8").toString("base64url");
const unb64 = (s: string) => Buffer.from(s, "base64url").toString("utf8");
const sign = (payload: string, key: Buffer) => createHmac("sha256", key).update(`unsub:${payload}`).digest("base64url");

/** A link token that proves the email owner may unsubscribe that one address in that one tenant. */
export const makeUnsubscribeToken = (tenantId: string, email: string, key: Buffer): string => {
  const payload = b64(JSON.stringify([tenantId, email.toLowerCase()]));
  return `${payload}.${sign(payload, key)}`;
};

export const readUnsubscribeToken = (token: string, key: Buffer): { tenantId: string; email: string } | null => {
  const [payload, sig, extra] = token.split(".");
  if (!payload || !sig || extra !== undefined) return null;
  const expected = Buffer.from(sign(payload, key));
  const given = Buffer.from(sig);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
  try {
    const parsed: unknown = JSON.parse(unb64(payload));
    if (!Array.isArray(parsed) || typeof parsed[0] !== "string" || typeof parsed[1] !== "string") return null;
    return { tenantId: parsed[0], email: parsed[1] };
  } catch {
    return null;
  }
};

/** Removes one sign-up record (and with it the proof of its consent). Another tenant's record cannot be removed. */
export const deleteOptin = async (db: Db, tenantId: string, id: string) => {
  await scoped(db, { tenantId }).remove(mailingListMembers, eq(mailingListMembers.optinId, id));
  await scoped(db, { tenantId }).remove(emailOptins, eq(emailOptins.id, id));
};

/** Removes several sign-up records of this tenant at once. Ids of another tenant match nothing. */
export const deleteOptins = async (db: Db, tenantId: string, ids: string[]) => {
  if (ids.length === 0) return;
  await scoped(db, { tenantId }).remove(mailingListMembers, inArray(mailingListMembers.optinId, ids));
  await scoped(db, { tenantId }).remove(emailOptins, inArray(emailOptins.id, ids));
};

export const listOptins = (db: Db, tenantId: string, limit = 500) =>
  scoped(db, { tenantId }).select(emailOptins).orderBy(desc(emailOptins.createdAt)).limit(limit);

/** Records the consent a person ticked. It is pending until they prove they own the address; pending rows get no marketing. */
export const recordPendingOptin = async (db: Db, tenantId: string, args: { email: string; consentText: string; source: string; listIds?: string[] }) => {
  const email = args.email.toLowerCase();
  const existing = (await scoped(db, { tenantId }).select(emailOptins, eq(emailOptins.email, email)).limit(1))[0];
  if (!existing) {
    try {
      await scoped(db, { tenantId }).insert(emailOptins, { id: randomUUID(), email, source: args.source, consentText: args.consentText });
    } catch (e) {
      const x = e as { code?: string; cause?: { code?: string } };
      if (x.code !== "ER_DUP_ENTRY" && x.cause?.code !== "ER_DUP_ENTRY") throw e; // a parallel submit already recorded it
    }
  } else if (existing.optedOutAt) {
    // they ticked the box again after unsubscribing: a fresh consent that must be confirmed again
    await scoped(db, { tenantId }).update(emailOptins, { optedOutAt: null, confirmedAt: null, consentText: args.consentText, source: args.source }, eq(emailOptins.email, email));
  }
  // The form they ticked the box on decides the mailing list (the default list when the form names none).
  const row = (await scoped(db, { tenantId }).select(emailOptins, eq(emailOptins.email, email)).limit(1))[0];
  if (row) await addOptinToLists(db, tenantId, row.id, await resolveListIds(db, tenantId, args.listIds ?? []));
};

/** The person clicked the emailed link, so the address is theirs. True only the first time. */
export const confirmOptin = async (db: Db, tenantId: string, email: string, userId: string): Promise<boolean> => {
  const e = email.toLowerCase();
  const row = (await scoped(db, { tenantId }).select(emailOptins, eq(emailOptins.email, e)).limit(1))[0];
  if (!row || row.optedOutAt) return false;
  const newly = !row.confirmedAt;
  if (newly || !row.userId) await scoped(db, { tenantId }).update(emailOptins, { userId, confirmedAt: row.confirmedAt ?? new Date() }, eq(emailOptins.email, e));
  return newly;
};

export const optOut = async (db: Db, tenantId: string, email: string) => {
  await scoped(db, { tenantId }).update(emailOptins, { optedOutAt: new Date() }, and(eq(emailOptins.email, email.toLowerCase()), isNull(emailOptins.optedOutAt))!);
};

/** Spreadsheet programs run text starting with = + - @ as a formula, so those cells get a leading apostrophe. */
export const csvCell = (value: string | Date | null): string => {
  let s = value instanceof Date ? value.toISOString() : (value ?? "");
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return `"${s.replace(/"/g, '""')}"`;
};

export const optinsToCsv = (rows: { email: string; source: string; consentText: string; createdAt: Date; confirmedAt?: Date | null; optedOutAt: Date | null }[]): string =>
  [
    ["email", "status", "source", "consent_text", "opted_in_at", "opted_out_at"].join(","),
    ...rows.map((r) => [r.email, r.optedOutAt ? "unsubscribed" : r.confirmedAt === null ? "pending" : "subscribed", r.source, r.consentText, r.createdAt, r.optedOutAt].map(csvCell).join(",")),
  ].join("\r\n");
