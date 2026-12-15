import { randomUUID } from "node:crypto";
import { and, eq, sum } from "drizzle-orm";
import type { MySql2Database } from "drizzle-orm/mysql2";
import { creditLedger, user } from "../db/schema.ts";

export class InsufficientCreditsError extends Error {}

type Db = MySql2Database<Record<string, unknown>>;

const isDuplicate = (e: unknown): boolean => {
  const err = e as { code?: string; errno?: number; cause?: { code?: string; errno?: number } };
  return err?.code === "ER_DUP_ENTRY" || err?.errno === 1062 || err?.cause?.code === "ER_DUP_ENTRY" || err?.cause?.errno === 1062;
};

export type LedgerEntry = {
  tenantId: string;
  userId: string;
  reason: string;
  idempotencyKey: string;
  refType?: string;
  refId?: string;
};

export const getBalance = async (db: Db, tenantId: string, userId: string): Promise<number> => {
  const [row] = await db
    .select({ total: sum(creditLedger.delta) })
    .from(creditLedger)
    .where(and(eq(creditLedger.tenantId, tenantId), eq(creditLedger.userId, userId)));
  return Number(row?.total ?? 0);
};

/** Add credits. Calling it again with the same idempotency key does nothing and reports applied: false. */
export const addCredits = async (db: Db, entry: LedgerEntry & { amount: number }): Promise<{ applied: boolean }> => {
  if (!Number.isInteger(entry.amount) || entry.amount <= 0) throw new Error("amount must be a positive integer");
  try {
    await db.insert(creditLedger).values({
      id: randomUUID(),
      tenantId: entry.tenantId,
      userId: entry.userId,
      delta: entry.amount,
      reason: entry.reason,
      refType: entry.refType ?? null,
      refId: entry.refId ?? null,
      idempotencyKey: entry.idempotencyKey,
    });
    return { applied: true };
  } catch (e) {
    if (isDuplicate(e)) return { applied: false };
    throw e;
  }
};

/**
 * Spend credits without ever going below zero, even with concurrent requests:
 * the user's row is locked for the duration of the check-and-insert.
 */
export const spendCredits = async (db: Db, entry: LedgerEntry & { amount: number }): Promise<{ applied: boolean }> => {
  if (!Number.isInteger(entry.amount) || entry.amount <= 0) throw new Error("amount must be a positive integer");
  return db.transaction(async (tx) => {
    await tx.select({ id: user.id }).from(user).where(eq(user.id, entry.userId)).for("update");

    const [existing] = await tx
      .select({ id: creditLedger.id })
      .from(creditLedger)
      .where(and(eq(creditLedger.tenantId, entry.tenantId), eq(creditLedger.idempotencyKey, entry.idempotencyKey)))
      .limit(1);
    if (existing) return { applied: false };

    const [row] = await tx
      .select({ total: sum(creditLedger.delta) })
      .from(creditLedger)
      .where(and(eq(creditLedger.tenantId, entry.tenantId), eq(creditLedger.userId, entry.userId)));
    if (Number(row?.total ?? 0) < entry.amount) throw new InsufficientCreditsError("Not enough credits");

    await tx.insert(creditLedger).values({
      id: randomUUID(),
      tenantId: entry.tenantId,
      userId: entry.userId,
      delta: -entry.amount,
      reason: entry.reason,
      refType: entry.refType ?? null,
      refId: entry.refId ?? null,
      idempotencyKey: entry.idempotencyKey,
    });
    return { applied: true };
  });
};

/**
 * Takes back credits after a refund: as many as the person still has, up to `amount`, never below zero.
 * Safe to call again with the same key. Returns how many were taken.
 */
export const clawBackCredits = async (db: Db, entry: LedgerEntry & { amount: number }): Promise<{ taken: number }> => {
  if (!Number.isInteger(entry.amount) || entry.amount <= 0) throw new Error("amount must be a positive integer");
  return db.transaction(async (tx) => {
    await tx.select({ id: user.id }).from(user).where(eq(user.id, entry.userId)).for("update");
    const [existing] = await tx
      .select({ delta: creditLedger.delta })
      .from(creditLedger)
      .where(and(eq(creditLedger.tenantId, entry.tenantId), eq(creditLedger.idempotencyKey, entry.idempotencyKey)))
      .limit(1);
    if (existing) return { taken: Math.abs(existing.delta) };
    const [row] = await tx
      .select({ total: sum(creditLedger.delta) })
      .from(creditLedger)
      .where(and(eq(creditLedger.tenantId, entry.tenantId), eq(creditLedger.userId, entry.userId)));
    const taken = Math.max(0, Math.min(entry.amount, Number(row?.total ?? 0)));
    if (taken === 0) return { taken: 0 };
    await tx.insert(creditLedger).values({
      id: randomUUID(), tenantId: entry.tenantId, userId: entry.userId, delta: -taken, reason: entry.reason,
      refType: entry.refType ?? null, refId: entry.refId ?? null, idempotencyKey: entry.idempotencyKey,
    });
    return { taken };
  });
};
