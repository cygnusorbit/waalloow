import { randomUUID } from "node:crypto";
import { and, eq, inArray, sum } from "drizzle-orm";
import type { MySql2Database } from "drizzle-orm/mysql2";
import { creditLedger, user } from "../db/schema.ts";
import { available, splitSpend, unspentExpired, type PoolRow } from "./credit-pools.ts";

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
  /** Plan credits: the module they belong to. Spending names the module so its plan credits go first. */
  module?: string;
  /** Plan credits only: when they lapse. */
  expiresAt?: Date;
};

type Pool = { module: string | null; rows: PoolRow[]; ids: { id: string; expiresAt: Date | null; delta: number }[] };

/** Every ledger row of one person, split into pools by module (null = shared). */
const readPools = async (db: Db, tenantId: string, userId: string): Promise<Pool[]> => {
  const rows = await db
    .select({ id: creditLedger.id, delta: creditLedger.delta, module: creditLedger.module, expiresAt: creditLedger.expiresAt })
    .from(creditLedger)
    .where(and(eq(creditLedger.tenantId, tenantId), eq(creditLedger.userId, userId)));
  const pools = new Map<string | null, Pool>();
  for (const r of rows) {
    const key = r.module ?? null;
    const pool = pools.get(key) ?? { module: key, rows: [], ids: [] };
    pool.rows.push({ delta: r.delta, expiresAt: r.expiresAt });
    pool.ids.push({ id: r.id, expiresAt: r.expiresAt, delta: r.delta });
    pools.set(key, pool);
  }
  return [...pools.values()];
};

/** What the person can spend now: the sum of the ledger minus plan credits that have expired and were not used. */
export const getBalance = async (db: Db, tenantId: string, userId: string, now = new Date()): Promise<number> => {
  const pools = await readPools(db, tenantId, userId);
  return pools.reduce((n, p) => n + available(p.rows, now), 0);
};

/** The same balance split into the shared pool and one line per module, with the next date plan credits lapse. */
export const getBalanceBreakdown = async (db: Db, tenantId: string, userId: string, now = new Date()) => {
  const pools = await readPools(db, tenantId, userId);
  const out: { module: string | null; available: number; nextExpiry: Date | null }[] = [];
  for (const p of pools) {
    const live = p.ids.filter((r) => r.delta > 0 && r.expiresAt && r.expiresAt.getTime() > now.getTime()).map((r) => r.expiresAt as Date);
    const n = available(p.rows, now);
    if (n === 0 && live.length === 0) continue;
    out.push({ module: p.module, available: n, nextExpiry: n > 0 && live.length ? new Date(Math.min(...live.map((d) => d.getTime()))) : null });
  }
  return out;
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
      module: entry.module ?? null,
      expiresAt: entry.expiresAt ?? null,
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
      .where(and(eq(creditLedger.tenantId, entry.tenantId), inArray(creditLedger.idempotencyKey, [entry.idempotencyKey, `${entry.idempotencyKey}:plan`])))
      .limit(1);
    if (existing) return { applied: false };

    const now = new Date();
    // Plan credits that expired and were not used lapse first, as one visible row per pool, so history shows where they went.
    const pools = await readPools(tx as unknown as Db, entry.tenantId, entry.userId);
    for (const p of pools) {
      const lost = unspentExpired(p.rows, now);
      if (lost <= 0) continue;
      const last = p.ids.filter((r) => r.delta > 0 && r.expiresAt && r.expiresAt.getTime() <= now.getTime()).sort((a, b) => (b.expiresAt as Date).getTime() - (a.expiresAt as Date).getTime())[0];
      await tx.insert(creditLedger).values({
        id: randomUUID(), tenantId: entry.tenantId, userId: entry.userId, delta: -lost, reason: "plan_credits_expired",
        refType: "credit_ledger", refId: last?.id ?? null, idempotencyKey: `lapse:${entry.userId}:${p.module ?? "shared"}:${last?.id ?? "x"}`.slice(0, 128), module: p.module,
      }).onDuplicateKeyUpdate({ set: { reason: "plan_credits_expired" } });
      p.rows.push({ delta: -lost, expiresAt: null });
    }
    const moduleRows = entry.module ? (pools.find((p) => p.module === entry.module)?.rows ?? []) : [];
    const sharedRows = pools.find((p) => p.module === null)?.rows ?? [];
    const split = splitSpend(entry.amount, entry.module ? available(moduleRows, now) : 0, entry.module ? available(sharedRows, now) : pools.reduce((n, p) => n + available(p.rows, now), 0));
    if (!split) throw new InsufficientCreditsError("Not enough credits");

    const base = { tenantId: entry.tenantId, userId: entry.userId, reason: entry.reason, refType: entry.refType ?? null, refId: entry.refId ?? null };
    if (split.fromModule > 0) {
      await tx.insert(creditLedger).values({ ...base, id: randomUUID(), delta: -split.fromModule, module: entry.module ?? null, idempotencyKey: split.fromShared > 0 ? `${entry.idempotencyKey}:plan` : entry.idempotencyKey });
    }
    if (split.fromShared > 0) {
      await tx.insert(creditLedger).values({ ...base, id: randomUUID(), delta: -split.fromShared, module: null, idempotencyKey: entry.idempotencyKey });
    }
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
