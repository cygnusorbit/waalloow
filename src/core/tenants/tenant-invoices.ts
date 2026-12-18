import { randomUUID } from "node:crypto";
import { and, count, desc, eq } from "drizzle-orm";
import type { MySql2Database } from "drizzle-orm/mysql2";
import { tenantInvoices, tenants } from "../db/schema.ts";
import { scoped } from "../db/scoped.ts";
import { toMinorUnits } from "../plans/price.ts";
import { TenantError } from "./tenants.ts";
import { canMarkPaid, canVoid, tenantInvoiceNumber } from "./tenant-invoice-rules.ts";

type Db = MySql2Database<Record<string, unknown>>;

export const listTenantInvoices = (db: Db, tenantId: string) => scoped(db, { tenantId }).select(tenantInvoices).orderBy(desc(tenantInvoices.createdAt));

export type NewTenantInvoice = { description: string; amount: string; currency: string; dueAt: string };

/** Issues one invoice to a White Label or Enterprise tenant. The number is TI-year-running number across the platform. */
export const issueTenantInvoice = async (db: Db, tenantId: string, raw: NewTenantInvoice, now = new Date()): Promise<string> => {
  const [t] = await db.select().from(tenants).where(eq(tenants.id, tenantId)).limit(1);
  if (!t || (t.type !== "white_label" && t.type !== "enterprise")) throw new TenantError("Invoices go to a White Label or Enterprise tenant.");
  const description = raw.description.trim();
  if (!description || description.length > 300) throw new TenantError("Write what the invoice is for, up to 300 characters.");
  const currency = raw.currency.trim().toUpperCase();
  if (!/^[A-Z]{3}$/.test(currency)) throw new TenantError("Currency is a three-letter code such as USD.");
  let amount: number;
  try { amount = toMinorUnits(raw.amount, currency); } catch (e) { throw new TenantError(e instanceof Error ? e.message : "Amount is not valid."); }
  if (amount <= 0) throw new TenantError("The amount must be more than zero.");
  let dueAt: Date | null = null;
  if (raw.dueAt.trim()) {
    dueAt = new Date(`${raw.dueAt.trim()}T00:00:00Z`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(raw.dueAt.trim()) || Number.isNaN(dueAt.getTime())) throw new TenantError("Due date is written like 2027-01-31.");
  }
  const [{ n } = { n: 0 }] = await db.select({ n: count() }).from(tenantInvoices);
  const number = tenantInvoiceNumber(now.getUTCFullYear(), Number(n) + 1);
  const id = randomUUID();
  await db.insert(tenantInvoices).values({ id, tenantId, number, description, amount, currency, dueAt });
  return number;
};

const load = async (db: Db, tenantId: string, id: string) => {
  const [inv] = await scoped(db, { tenantId }).select(tenantInvoices, eq(tenantInvoices.id, id)).limit(1);
  if (!inv) throw new TenantError("Invoice not found.");
  return inv;
};

export const markTenantInvoicePaid = async (db: Db, tenantId: string, id: string, note: string, now = new Date()): Promise<void> => {
  const inv = await load(db, tenantId, id);
  if (!canMarkPaid(inv.status)) throw new TenantError("Only an issued invoice can be marked paid.");
  if (note.trim().length > 200) throw new TenantError("The payment note can be up to 200 characters.");
  await scoped(db, { tenantId }).update(tenantInvoices, { status: "paid", paidAt: now, paidNote: note.trim() || null }, and(eq(tenantInvoices.id, id), eq(tenantInvoices.status, "issued"))!);
};

export const voidTenantInvoice = async (db: Db, tenantId: string, id: string): Promise<void> => {
  const inv = await load(db, tenantId, id);
  if (!canVoid(inv.status)) throw new TenantError("Only an issued invoice can be voided.");
  await scoped(db, { tenantId }).update(tenantInvoices, { status: "void" }, and(eq(tenantInvoices.id, id), eq(tenantInvoices.status, "issued"))!);
};
