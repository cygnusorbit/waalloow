import { randomUUID } from "node:crypto";
import { and, desc, eq, inArray } from "drizzle-orm";
import type { MySql2Database } from "drizzle-orm/mysql2";
import { parseSecretsKey } from "../crypto/secrets.ts";
import { planEntitlements, plans, userSubscriptions } from "../db/schema.ts";
import { isMaster } from "../auth/master.ts";
import { stillRunning } from "../entitlements/resolve.ts";
import { emitEvent } from "../webhooks/webhooks.ts";

type Db = MySql2Database<Record<string, unknown>>;
export const FREE_PLAN_KEY = "free";

export type Interval = "month" | "year";
export const addInterval = (from: Date, interval: Interval): Date => {
  const d = new Date(from);
  if (interval === "year") d.setUTCFullYear(d.getUTCFullYear() + 1);
  else d.setUTCMonth(d.getUTCMonth() + 1);
  return d;
};

export type UserPlan = {
  plan: typeof plans.$inferSelect | null;
  subscription: typeof userSubscriptions.$inferSelect | null;
  /** key -> limit. A null limit means unlimited. */
  entitlements: Map<string, number | null>;
  /** The Master account is not held to plan limits (plan section 6). Not set while the Master views as a customer: then the customer's own plan applies. */
  master: boolean;
};

/** The plan a customer is on right now: their live subscription, or the free plan. */
export const getUserPlan = async (db: Db, tenantId: string, userId: string, now: Date = new Date()): Promise<UserPlan> => {
  const subs = await db
    .select()
    .from(userSubscriptions)
    .where(and(eq(userSubscriptions.tenantId, tenantId), eq(userSubscriptions.userId, userId), inArray(userSubscriptions.status, ["active", "past_due"])))
    .orderBy(desc(userSubscriptions.createdAt));
  // A paid-up plan runs to its period end. A plan whose renewal failed keeps working until its grace period ends.
  const live = subs.find((s) => (s.status === "past_due" ? Boolean(s.graceUntil && s.graceUntil.getTime() > now.getTime()) : !s.currentPeriodEnd || s.currentPeriodEnd.getTime() > now.getTime())) ?? null;
  const [plan] = live
    ? await db.select().from(plans).where(eq(plans.id, live.planId)).limit(1)
    : await db.select().from(plans).where(eq(plans.key, FREE_PLAN_KEY)).limit(1);
  const rows = plan ? await db.select().from(planEntitlements).where(eq(planEntitlements.planId, plan.id)) : [];
  return { master: await isMaster(db, userId), plan: plan ?? null, subscription: live, entitlements: new Map(stillRunning(rows, live?.createdAt ?? null, now).map((r) => [r.key, r.limitValue])) };
};

/** A numeric limit from the person's plan. Missing on the plan means `fallback`; present without a number means unlimited. */
export const limitFor = (up: UserPlan, key: string, fallback: number): number => {
  if (up.master) return Number.POSITIVE_INFINITY;
  if (!up.entitlements.has(key)) return fallback;
  const v = up.entitlements.get(key);
  return v === null || v === undefined ? Number.POSITIVE_INFINITY : v;
};

export const assignPlan = async (
  db: Db,
  args: { tenantId: string; userId: string; planId: string; source: "manual" | "stripe"; externalId?: string; customerRef?: string; periodEnd?: Date | null },
): Promise<void> => {
  const [plan] = await db.select().from(plans).where(eq(plans.id, args.planId)).limit(1);
  if (!plan || plan.status === "retired") throw new Error("That plan is not available.");
  let renewal = false;
  await db.transaction(async (tx) => {
    if (args.externalId) {
      const [same] = await tx
        .select()
        .from(userSubscriptions)
        .where(and(eq(userSubscriptions.tenantId, args.tenantId), eq(userSubscriptions.externalId, args.externalId), inArray(userSubscriptions.status, ["active", "past_due"])))
        .limit(1);
      if (same) {
        await tx.update(userSubscriptions).set({ planId: args.planId, currentPeriodEnd: args.periodEnd ?? same.currentPeriodEnd }).where(eq(userSubscriptions.id, same.id));
        renewal = same.planId === args.planId;
        return;
      }
    }
    await tx
      .update(userSubscriptions)
      .set({ status: "canceled" })
      .where(and(eq(userSubscriptions.tenantId, args.tenantId), eq(userSubscriptions.userId, args.userId), inArray(userSubscriptions.status, ["active", "past_due"])));
    await tx.insert(userSubscriptions).values({
      id: randomUUID(), tenantId: args.tenantId, userId: args.userId, planId: args.planId, status: "active",
      source: args.source, externalId: args.externalId ?? null, customerRef: args.customerRef ?? null, currentPeriodEnd: args.periodEnd ?? null,
    });
  });
  // Tell outgoing webhooks (never throws). A renewal of the same plan is not a change.
  if (!renewal) {
    let key: Buffer | null = null;
    try {
      key = parseSecretsKey(process.env.SECRETS_KEY);
    } catch {
      key = null;
    }
    if (key) await emitEvent(db, args.tenantId, "plan.changed", { userId: args.userId, planId: args.planId, planName: plan.name, source: args.source }, key);
  }
};

export const cancelSubscription = async (db: Db, tenantId: string, subscriptionId: string) => {
  await db.update(userSubscriptions).set({ status: "canceled" }).where(and(eq(userSubscriptions.tenantId, tenantId), eq(userSubscriptions.id, subscriptionId)));
};

export const cancelByExternalId = async (db: Db, tenantId: string, externalId: string) => {
  await db.update(userSubscriptions).set({ status: "canceled", graceUntil: null }).where(and(eq(userSubscriptions.tenantId, tenantId), eq(userSubscriptions.externalId, externalId)));
};

export const renewByExternalId = async (db: Db, tenantId: string, externalId: string, periodEnd: Date): Promise<boolean> => {
  const [sub] = await db.select().from(userSubscriptions).where(and(eq(userSubscriptions.tenantId, tenantId), eq(userSubscriptions.externalId, externalId))).limit(1);
  if (!sub) return false;
  await db.update(userSubscriptions).set({ currentPeriodEnd: periodEnd, status: "active", graceUntil: null }).where(eq(userSubscriptions.id, sub.id));
  return true;
};

/**
 * A renewal payment failed. The first failure starts the grace period; later retries of the same failure change nothing.
 * Returns the customer to warn, or null when there is nothing new to say.
 */
export const markPastDueByExternalId = async (db: Db, tenantId: string, externalId: string, graceUntil: Date): Promise<{ userId: string } | null> => {
  const [sub] = await db.select().from(userSubscriptions).where(and(eq(userSubscriptions.tenantId, tenantId), eq(userSubscriptions.externalId, externalId), eq(userSubscriptions.status, "active"))).limit(1);
  if (!sub) return null;
  await db.update(userSubscriptions).set({ status: "past_due", graceUntil }).where(eq(userSubscriptions.id, sub.id));
  return { userId: sub.userId };
};
