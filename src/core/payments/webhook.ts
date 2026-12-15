import { and, eq } from "drizzle-orm";
import type { MySql2Database } from "drizzle-orm/mysql2";
import { randomUUID } from "node:crypto";
import { orders, payments, webhookEvents } from "../db/schema.ts";
import type { PaymentEvent } from "./types.ts";

type Db = MySql2Database<Record<string, unknown>>;

/**
 * Applies verified gateway events. Only a success whose amount and currency match our own order counts.
 * `markPaid` is idempotent, so a repeated event is harmless; the event id is recorded for the audit trail.
 */
export const applyPaymentEvents = async (
  db: Db,
  args: { provider: string; tenantId: string; events: PaymentEvent[]; markPaid: (orderId: string) => Promise<unknown> },
): Promise<{ paid: number; ignored: number }> => {
  let paid = 0;
  let ignored = 0;
  for (const ev of args.events) {
    if (ev.type !== "payment.succeeded" || !ev.orderId) { ignored++; continue; }
    const [order] = await db.select().from(orders).where(and(eq(orders.id, ev.orderId), eq(orders.tenantId, args.tenantId))).limit(1);
    if (!order || order.total !== ev.amount || order.currency.toUpperCase() !== (ev.currency ?? "").toUpperCase()) { ignored++; continue; }
    // Keep the provider's money reference: a refund later needs it.
    if (ev.paymentRef) await db.update(payments).set({ paymentRef: ev.paymentRef }).where(and(eq(payments.orderId, order.id), eq(payments.tenantId, args.tenantId)));
    await args.markPaid(order.id);
    paid++;
    await db.insert(webhookEvents).values({ id: randomUUID(), provider: args.provider, eventId: ev.eventId }).onDuplicateKeyUpdate({ set: { provider: args.provider } });
  }
  return { paid, ignored };
};
