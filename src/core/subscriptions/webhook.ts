import { eq } from "drizzle-orm";
import type { MySql2Database } from "drizzle-orm/mysql2";
import { plans, user } from "../db/schema.ts";
import type { PaymentEvent } from "../payments/types.ts";
import { addInterval, assignPlan, cancelByExternalId, markPastDueByExternalId, renewByExternalId } from "./service.ts";
import { pushPlanToGhl } from "./ghl.ts";

type Db = MySql2Database<Record<string, unknown>>;

/**
 * Applies verified subscription events. A start only counts when the plan is on sale, the person exists
 * and the amount and currency match the plan's price, so a tampered checkout cannot buy a cheaper plan.
 */
export const applySubscriptionEvents = async (db: Db, args: { tenantId: string; events: PaymentEvent[]; now?: Date; ghlKey?: Buffer; graceDays?: number }) => {
  const now = args.now ?? new Date();
  const result = { started: 0, renewed: 0, canceled: 0, ignored: 0, pastDue: [] as { userId: string; graceUntil: Date }[] };
  for (const ev of args.events) {
    if (ev.type === "subscription.started") {
      const [plan] = ev.planId ? await db.select().from(plans).where(eq(plans.id, ev.planId)).limit(1) : [];
      const [person] = ev.userId ? await db.select({ id: user.id }).from(user).where(eq(user.id, ev.userId)).limit(1) : [];
      if (!plan || plan.status === "retired" || !person || !ev.providerRef || plan.priceAmount <= 0 || plan.priceAmount !== ev.amount || plan.priceCurrency.toUpperCase() !== (ev.currency ?? "").toUpperCase()) {
        result.ignored++;
        continue;
      }
      await assignPlan(db, { tenantId: args.tenantId, userId: person.id, planId: plan.id, source: "stripe", externalId: ev.providerRef, customerRef: ev.customerRef, periodEnd: plan.billingInterval === "one_time" ? null : addInterval(now, plan.billingInterval) });
      result.started++;
      if (args.ghlKey) await pushPlanToGhl(db, { tenantId: args.tenantId, userId: person.id, key: args.ghlKey });
    } else if (ev.type === "subscription.renewed") {
      const ok = ev.providerRef && ev.periodEnd ? await renewByExternalId(db, args.tenantId, ev.providerRef, new Date(ev.periodEnd)) : false;
      if (ok) result.renewed++; else result.ignored++;
    } else if (ev.type === "subscription.payment_failed" && ev.providerRef) {
      const graceUntil = new Date(now.getTime() + Math.max(0, args.graceDays ?? 7) * 86_400_000);
      const who = await markPastDueByExternalId(db, args.tenantId, ev.providerRef, graceUntil);
      if (who) result.pastDue.push({ userId: who.userId, graceUntil }); else result.ignored++;
    } else if (ev.type === "subscription.canceled" && ev.providerRef) {
      await cancelByExternalId(db, args.tenantId, ev.providerRef);
      result.canceled++;
    } else {
      result.ignored++;
    }
  }
  return result;
};
