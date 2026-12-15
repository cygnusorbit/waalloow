import { randomUUID } from "node:crypto";
import { and, asc, desc, eq } from "drizzle-orm";
import type { MySql2Database } from "drizzle-orm/mysql2";
import { emailOptins, emailSuppressions } from "../db/schema.ts";
import { scoped } from "../db/scoped.ts";
import type { Mail, Mailer } from "./send.ts";

type Db = MySql2Database<Record<string, unknown>>;

export class SuppressionError extends Error {}
export type SuppressionReason = "bounce" | "complaint" | "manual";

export const normalizeEmail = (email: string): string => {
  const e = email.trim().toLowerCase();
  if (e.length > 191 || !/^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]{2,}$/.test(e)) throw new SuppressionError("Enter a valid email address.");
  return e;
};

const isDuplicate = (e: unknown) => {
  const x = e as { code?: string; cause?: { code?: string } };
  return x.code === "ER_DUP_ENTRY" || x.cause?.code === "ER_DUP_ENTRY";
};

/** Adds an address. An address already listed keeps its first reason (a hand-made entry never hides a bounce). */
export const addSuppression = async (db: Db, tenantId: string, args: { email: string; reason: SuppressionReason; note?: string }): Promise<boolean> => {
  const email = normalizeEmail(args.email);
  try {
    await scoped(db, { tenantId }).insert(emailSuppressions, { id: randomUUID(), email, reason: args.reason, note: (args.note ?? "").replace(/[\r\n]+/g, " ").trim().slice(0, 191) || null });
    return true;
  } catch (e) {
    if (isDuplicate(e)) return false;
    throw e;
  }
};

export const removeSuppression = async (db: Db, tenantId: string, id: string): Promise<void> => {
  await scoped(db, { tenantId }).remove(emailSuppressions, eq(emailSuppressions.id, id));
};

export const listSuppressions = (db: Db, tenantId: string) => scoped(db, { tenantId }).select(emailSuppressions).orderBy(desc(emailSuppressions.createdAt)).limit(1000);

/** Marketing skips every listed address; transactional mail (sign-in links, receipts) skips only bounces and complaints. */
export const isSuppressed = async (db: Db, tenantId: string, email: string, opts: { marketing: boolean }): Promise<boolean> => {
  const [row] = await scoped(db, { tenantId }).select(emailSuppressions, eq(emailSuppressions.email, email.trim().toLowerCase())).limit(1);
  if (!row) return false;
  return opts.marketing || row.reason !== "manual";
};

/** True only for an address that confirmed, has not unsubscribed and is not suppressed. The one check a marketing sender must pass. */
export const canSendMarketing = async (db: Db, tenantId: string, email: string): Promise<boolean> => {
  const e = email.trim().toLowerCase();
  const [optin] = await scoped(db, { tenantId }).select(emailOptins, and(eq(emailOptins.email, e))!).orderBy(asc(emailOptins.createdAt)).limit(1);
  if (!optin?.confirmedAt || optin.optedOutAt) return false;
  return !(await isSuppressed(db, tenantId, e, { marketing: true }));
};

/**
 * A permanent "this recipient does not exist or refuses mail" answer from the mail server (550, 551, 553, 554 at RCPT TO, or an
 * enhanced code 5.1.x). 552 (mailbox full) and every 4xx answer are temporary, so they are not counted.
 */
export const isPermanentRecipientFailure = (err: unknown): boolean => {
  const e = err as { responseCode?: number; command?: string; response?: string; message?: string } | null;
  const code = e?.responseCode;
  if (typeof code !== "number" || code < 500 || code >= 600 || code === 552) return false;
  const text = `${e?.response ?? ""} ${e?.message ?? ""}`;
  return e?.command === "RCPT TO" || /\b5\.1\.[1-6]\b/.test(text);
};

/**
 * Wraps a mailer: skips suppressed addresses, and adds an address to the list when the server says it can never be delivered.
 * A problem reading or writing the list never stops mail: it is logged and the mail goes on.
 */
export const withSuppression = (mailer: Mailer, db: Db, tenantId: string): Mailer => ({
  async send(mail: Mail) {
    const marketing = Boolean(mail.headers?.["List-Unsubscribe"]);
    try {
      if (await isSuppressed(db, tenantId, mail.to, { marketing })) {
        console.warn("[email] not sent: the address is on the suppression list");
        return;
      }
    } catch (e) {
      console.error("[email] suppression list could not be read:", e instanceof Error ? e.message : e);
    }
    try {
      await mailer.send(mail);
    } catch (e) {
      if (isPermanentRecipientFailure(e)) {
        const note = String((e as { response?: string }).response ?? (e as Error).message).slice(0, 150);
        await addSuppression(db, tenantId, { email: mail.to, reason: "bounce", note }).catch((x) => console.error("[email] bounce could not be recorded:", x instanceof Error ? x.message : x));
      }
      throw e;
    }
  },
});
