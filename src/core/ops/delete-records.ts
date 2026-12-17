import { and, eq } from "drizzle-orm";
import type { MySql2Database } from "drizzle-orm/mysql2";
import { apiKeys, bsProjects, invoices, jobs, orders, payments } from "../db/schema.ts";
import { scoped } from "../db/scoped.ts";
import { OpsError } from "./ops.ts";

type Db = MySql2Database<Record<string, unknown>>;

/** Orders that never took money. A paid or refunded order is kept for the books: refund it instead. */
export const DELETABLE_ORDER = ["pending", "failed", "canceled"] as const;
/** Jobs that have finished. A waiting or running job is cancelled first. */
export const DELETABLE_JOB = ["done", "failed", "cancelled"] as const;

export const deleteOrder = async (db: Db, tenantId: string, id: string): Promise<void> => {
  const [order] = await scoped(db, { tenantId }).select(orders, eq(orders.id, id));
  if (!order) throw new OpsError("That order no longer exists.");
  if (!(DELETABLE_ORDER as readonly string[]).includes(order.status)) throw new OpsError("A paid or refunded order keeps its history. Use Refund instead.");
  const [invoice] = await scoped(db, { tenantId }).select(invoices, eq(invoices.orderId, id));
  if (invoice && invoice.status !== "draft") throw new OpsError(`Invoice ${invoice.number} was issued for this order, so the order stays for the books.`);
  await db.transaction(async (tx) => {
    const s = scoped(tx as unknown as Db, { tenantId });
    await s.update(bsProjects, { orderId: null }, eq(bsProjects.orderId, id));
    await s.remove(payments, eq(payments.orderId, id));
    await s.remove(invoices, eq(invoices.orderId, id));
    await s.remove(orders, and(eq(orders.id, id), eq(orders.tenantId, tenantId))!);
  });
};

export const deleteJob = async (db: Db, tenantId: string, id: string): Promise<void> => {
  const [job] = await scoped(db, { tenantId }).select(jobs, eq(jobs.id, id));
  if (!job) throw new OpsError("That job no longer exists.");
  if (!(DELETABLE_JOB as readonly string[]).includes(job.status)) throw new OpsError("Cancel a waiting job first. A running job cannot be deleted.");
  await scoped(db, { tenantId }).remove(jobs, eq(jobs.id, id));
};

export const deleteApiKey = async (db: Db, tenantId: string, id: string): Promise<void> => {
  const [key] = await scoped(db, { tenantId }).select(apiKeys, eq(apiKeys.id, id));
  if (!key) throw new OpsError("That key no longer exists.");
  if (!key.revokedAt) throw new OpsError("Revoke the key first, then delete it.");
  await scoped(db, { tenantId }).remove(apiKeys, eq(apiKeys.id, id));
};
