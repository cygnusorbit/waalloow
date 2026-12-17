import { randomUUID } from "node:crypto";
import { and, eq, isNull, lt, or, sql } from "drizzle-orm";
import type { MySql2Database } from "drizzle-orm/mysql2";
import { coupons, orders } from "../db/schema.ts";
import { scoped } from "../db/scoped.ts";
import { toMinorUnits } from "../plans/price.ts";

type Db = MySql2Database<Record<string, unknown>>;
export class CouponError extends Error {}

export type CouponInput = { code: string; kind: "percent" | "fixed"; value: string; currency: string; maxUses: string; expires: string };

/** Checks the coupon form and returns the row to store. Codes are kept in capitals. */
export const validateCoupon = (raw: CouponInput, now = new Date()) => {
  const code = raw.code.trim().toUpperCase();
  if (!/^[A-Z0-9_-]{3,40}$/.test(code)) throw new CouponError("The code uses letters, numbers, dashes and underscores, 3 to 40 characters.");
  if (raw.kind !== "percent" && raw.kind !== "fixed") throw new CouponError("Choose a percent or a fixed amount.");
  let value: number;
  let currency: string | null = null;
  if (raw.kind === "percent") {
    if (!/^\d{1,3}$/.test(raw.value.trim()) || Number(raw.value) < 1 || Number(raw.value) > 100) throw new CouponError("A percent coupon is a whole number from 1 to 100.");
    value = Number(raw.value);
  } else {
    currency = raw.currency.trim().toUpperCase();
    if (!/^[A-Z]{3}$/.test(currency)) throw new CouponError("A fixed coupon needs a 3-letter currency such as USD.");
    try {
      value = toMinorUnits(raw.value, currency);
    } catch (e) {
      throw new CouponError((e as Error).message);
    }
    if (value < 1) throw new CouponError("The amount must be more than zero.");
  }
  let maxUses: number | null = null;
  if (raw.maxUses.trim()) {
    if (!/^\d{1,7}$/.test(raw.maxUses.trim()) || Number(raw.maxUses) < 1) throw new CouponError("Uses is a whole number of 1 or more, or empty for no limit.");
    maxUses = Number(raw.maxUses);
  }
  let expiresAt: Date | null = null;
  if (raw.expires.trim()) {
    expiresAt = new Date(`${raw.expires.trim()}T23:59:59Z`);
    if (Number.isNaN(expiresAt.getTime()) || expiresAt.getTime() < now.getTime()) throw new CouponError("The last day must be today or later.");
  }
  return { code, kind: raw.kind, value, currency, maxUses, expiresAt };
};

export const createCoupon = async (db: Db, tenantId: string, input: ReturnType<typeof validateCoupon>): Promise<string> => {
  const id = randomUUID();
  try {
    await scoped(db, { tenantId }).insert(coupons, { id, ...input, active: true, used: 0 });
  } catch (e) {
    const err = e as { code?: string; errno?: number; cause?: { code?: string } };
    if (err?.code === "ER_DUP_ENTRY" || err?.errno === 1062 || err?.cause?.code === "ER_DUP_ENTRY") throw new CouponError("That code already exists.");
    throw e;
  }
  return id;
};

export const listCoupons = (db: Db, tenantId: string) => scoped(db, { tenantId }).select(coupons);

export const setCouponActive = (db: Db, tenantId: string, id: string, active: boolean) => scoped(db, { tenantId }).update(coupons, { active }, eq(coupons.id, id));

/** Why a coupon must stay, or null when it can go. A coupon that was ever used stays, so old orders keep their record of it. */
export const couponDeleteBlock = (c: { used: number }, orderCount: number): string | null => {
  const n = Math.max(c.used, orderCount);
  return n > 0 ? `This coupon was used on ${n} order${n === 1 ? "" : "s"}. Turn it off instead; the orders keep their record of it.` : null;
};

/** Deletes a coupon nobody has used. */
export const deleteCoupon = async (db: Db, tenantId: string, id: string): Promise<void> => {
  const s = scoped(db, { tenantId });
  const [c] = await s.select(coupons, eq(coupons.id, id)).limit(1);
  if (!c) throw new CouponError("That coupon no longer exists. Reload the page.");
  const block = couponDeleteBlock(c, (await s.select(orders, eq(orders.couponCode, c.code))).length);
  if (block) throw new CouponError(block);
  await s.remove(coupons, eq(coupons.id, id));
};

/** What a coupon takes off a price. Never more than the price, never negative. */
export const discountFor = (c: { kind: "percent" | "fixed"; value: number }, subtotal: number): number =>
  Math.max(0, Math.min(subtotal, c.kind === "percent" ? Math.floor((subtotal * c.value) / 100) : c.value));

/**
 * Looks the code up and checks it is usable for this price and currency. Does not use it up.
 * The error text is safe to show the customer.
 */
export const checkCoupon = async (db: Db, tenantId: string, codeRaw: string, currency: string, subtotal: number, now = new Date()) => {
  const code = codeRaw.trim().toUpperCase();
  const [c] = await scoped(db, { tenantId }).select(coupons, eq(coupons.code, code)).limit(1);
  if (!c || !c.active) throw new CouponError("That coupon code is not valid.");
  if (c.expiresAt && c.expiresAt.getTime() < now.getTime()) throw new CouponError("That coupon has expired.");
  if (c.maxUses !== null && c.used >= c.maxUses) throw new CouponError("That coupon has been used up.");
  if (c.kind === "fixed" && (c.currency ?? "").toUpperCase() !== currency.toUpperCase()) throw new CouponError("That coupon is for a different currency.");
  return { coupon: c, discount: discountFor(c, subtotal) };
};

/** Uses one redemption. Atomic, so two buyers cannot take the last use. Returns false when it is used up. */
export const redeemCoupon = async (db: Db, tenantId: string, id: string): Promise<boolean> => {
  const [res] = await db
    .update(coupons)
    .set({ used: sql`${coupons.used} + 1` })
    .where(and(eq(coupons.tenantId, tenantId), eq(coupons.id, id), or(isNull(coupons.maxUses), lt(coupons.used, coupons.maxUses))));
  return (res as unknown as { affectedRows: number }).affectedRows === 1;
};
