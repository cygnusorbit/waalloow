import { and, eq } from "drizzle-orm";
import type { MySql2Database } from "drizzle-orm/mysql2";
import { invoices, orders, payments } from "../db/schema.ts";
import { scoped } from "../db/scoped.ts";
import { writeAudit } from "../audit/log.ts";
import { clawBackCredits } from "../payments/ledger.ts";
import type { PaymentGateway } from "../payments/types.ts";

type Db = MySql2Database<Record<string, unknown>>;
export class RefundError extends Error {}

export type RefundDeps = {
  db: Db;
  onlineGateway?: (tenantId: string) => Promise<{ gateway: PaymentGateway; config: Record<string, unknown> } | null>;
};

/**
 * Refunds a whole paid order (Refunds and coupons). Order of work, so a crash can be retried safely:
 * 1. ask the gateway (its refund key makes a repeat harmless), 2. mark order, payment and invoice, 3. take back credits.
 * `elsewhere` records a refund that was already paid in the provider's own dashboard (and is the way for manual payments).
 */
export const refundOrder = async (
  deps: RefundDeps,
  args: { tenantId: string; orderId: string; actorId: string; elsewhere?: boolean; onRefunded?: (orderId: string) => Promise<void> },
): Promise<{ creditsTaken: number }> => {
  const s = scoped(deps.db, { tenantId: args.tenantId });
  const [order] = await s.select(orders, eq(orders.id, args.orderId)).limit(1);
  if (!order) throw new RefundError("Order not found.");
  if (order.status !== "paid") throw new RefundError(order.status === "refunded" ? "This order is already refunded." : "Only a paid order can be refunded.");
  const [pay] = await s.select(payments, and(eq(payments.orderId, order.id), eq(payments.status, "succeeded"))).limit(1);
  if (!pay) throw new RefundError("This order has no completed payment to refund.");

  if (!args.elsewhere && pay.provider !== "manual") {
    const online = await deps.onlineGateway?.(args.tenantId);
    if (!online || online.gateway.provider !== pay.provider || !online.gateway.refund) throw new RefundError(`${pay.provider} is not switched on, so it cannot refund here. Refund it in the provider's dashboard, then record it with the "already refunded" switch.`);
    if (!pay.paymentRef) throw new RefundError("This payment has no provider reference (it was paid before refunds were added). Refund it in the provider's dashboard, then record it with the \"already refunded\" switch.");
    await online.gateway.refund(pay.paymentRef, order.total, online.config);
  }

  await s.update(orders, { status: "refunded" }, eq(orders.id, order.id));
  await s.update(payments, { status: "refunded" }, eq(payments.id, pay.id));
  await s.update(invoices, { status: "void" }, eq(invoices.orderId, order.id));
  await args.onRefunded?.(order.id);

  let creditsTaken = 0;
  if (order.kind === "credits" && order.credits) {
    creditsTaken = (await clawBackCredits(deps.db, { tenantId: args.tenantId, userId: order.userId, amount: order.credits, reason: "refund", refType: "order", refId: order.id, idempotencyKey: `refund:${order.id}` })).taken;
  }
  await writeAudit(deps.db, args.tenantId, { actorId: args.actorId, action: "order.refund", target: order.id, detail: { elsewhere: Boolean(args.elsewhere), creditsTaken } });
  return { creditsTaken };
};
