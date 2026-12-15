import { randomUUID } from "node:crypto";
import { and, desc, eq } from "drizzle-orm";
import type { MySql2Database } from "drizzle-orm/mysql2";
import { invoices, orders } from "../db/schema.ts";
import { scoped } from "../db/scoped.ts";
import { getGeneralSettings } from "../settings/platform-settings.ts";

type Db = MySql2Database<Record<string, unknown>>;

export const DEFAULT_INVOICE_PREFIX = "INV";

/** "INV-000042": the prefix from General settings and a running number inside the tenant. */
export const invoiceNumber = (prefix: string, seq: number): string => `${prefix.trim() || DEFAULT_INVOICE_PREFIX}-${String(seq).padStart(6, "0")}`;

const isDuplicate = (e: unknown): boolean => {
  const err = e as { code?: string; errno?: number; cause?: { code?: string; errno?: number } };
  return err?.code === "ER_DUP_ENTRY" || err?.errno === 1062 || err?.cause?.code === "ER_DUP_ENTRY" || err?.cause?.errno === 1062;
};

/**
 * Gives a paid order its invoice. Safe to call again: one invoice per order, and a number is never reused.
 * Returns null when the order is not paid (or not this tenant's).
 */
export const issueInvoice = async (db: Db, tenantId: string, orderId: string): Promise<{ id: string; number: string; created: boolean } | null> => {
  const s = scoped(db, { tenantId });
  const [order] = await s.select(orders, eq(orders.id, orderId)).limit(1);
  if (!order || (order.status !== "paid" && order.status !== "refunded")) return null;
  const prefix = (await getGeneralSettings(db, tenantId)).invoicePrefix;
  for (let attempt = 0; attempt < 6; attempt++) {
    const [existing] = await s.select(invoices, eq(invoices.orderId, orderId)).limit(1);
    if (existing) return { id: existing.id, number: existing.number, created: false };
    const [last] = await s.select(invoices).orderBy(desc(invoices.seq)).limit(1);
    const seq = (last?.seq ?? 0) + 1;
    const id = randomUUID();
    try {
      await s.insert(invoices, { id, orderId, seq, number: invoiceNumber(prefix, seq), status: "issued" });
      return { id, number: invoiceNumber(prefix, seq), created: true };
    } catch (e) {
      if (!isDuplicate(e)) throw e;
    }
  }
  throw new Error("Could not reserve an invoice number. Please try again.");
};

export type InvoiceRow = { id: string; number: string; status: "draft" | "issued" | "void"; issuedAt: Date; orderId: string; total: number; currency: string };

/** A customer's own invoices, newest first. */
export const listInvoicesFor = async (db: Db, tenantId: string, userId: string): Promise<InvoiceRow[]> => {
  const s = scoped(db, { tenantId });
  const mine = await s.select(orders, eq(orders.userId, userId));
  if (mine.length === 0) return [];
  const byId = new Map(mine.map((o) => [o.id, o]));
  const all = await s.select(invoices).orderBy(desc(invoices.seq));
  return all
    .filter((i) => byId.has(i.orderId))
    .map((i) => ({ id: i.id, number: i.number, status: i.status, issuedAt: i.createdAt, orderId: i.orderId, total: byId.get(i.orderId)!.total, currency: byId.get(i.orderId)!.currency }));
};

/** One invoice with its order, only when it belongs to this customer. */
export const getInvoiceFor = async (db: Db, tenantId: string, userId: string, invoiceId: string) => {
  const s = scoped(db, { tenantId });
  const [inv] = await s.select(invoices, eq(invoices.id, invoiceId)).limit(1);
  if (!inv) return null;
  const [order] = await s.select(orders, and(eq(orders.id, inv.orderId), eq(orders.userId, userId))).limit(1);
  return order ? { invoice: inv, order } : null;
};
