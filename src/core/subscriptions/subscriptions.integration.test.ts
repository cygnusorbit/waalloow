import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { eq, inArray } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import { createPool } from "mysql2/promise";
import * as s from "../db/schema.ts";
import { assignPlan, cancelSubscription, FREE_PLAN_KEY, getUserPlan, limitFor } from "./service.ts";
import { applySubscriptionEvents } from "./webhook.ts";

const url = process.env.DATABASE_URL;

test("subscriptions: free default, plan limits, manual and Stripe events, expiry", { skip: !url }, async () => {
  const pool = createPool({ uri: url as string, timezone: "Z", connectionLimit: 10, flags: ["FOUND_ROWS"] });
  const db = drizzle(pool, { schema: s, mode: "default" });
  const run = randomUUID().slice(0, 8);
  const tenantId = randomUUID();
  const other = randomUUID();
  const userId = `sub-u-${run}`;
  const planIds: string[] = [];
  let createdFree = false;
  let freeId: string | undefined;
  try {
    await db.insert(s.user).values({ id: userId, name: "Sub", email: `sub-${run}@example.test`, emailVerified: true });
    const [existingFree] = await db.select().from(s.plans).where(eq(s.plans.key, FREE_PLAN_KEY)).limit(1);
    freeId = existingFree?.id;
    if (!freeId) {
      freeId = randomUUID();
      createdFree = true;
      await db.insert(s.plans).values({ id: freeId, key: FREE_PLAN_KEY, name: "Free" });
    }
    const mk = async (key: string, price: number, status: "active" | "retired" = "active") => {
      const id = randomUUID();
      planIds.push(id);
      await db.insert(s.plans).values({ id, key: `${key}-${run}`, name: key, status, priceAmount: price, priceCurrency: "USD", billingInterval: "month" });
      return id;
    };
    const pro = await mk("pro", 2900);
    const old = await mk("old", 100, "retired");
    await db.insert(s.planEntitlements).values([
      { id: randomUUID(), planId: pro, key: "bs.samples_per_day", limitValue: 50 },
      { id: randomUUID(), planId: pro, key: "bs.loop", limitValue: null },
    ]);

    // nobody has a subscription: free plan, fallback limit
    let up = await getUserPlan(db, tenantId, userId);
    assert.equal(up.plan?.key, FREE_PLAN_KEY);
    assert.equal(limitFor(up, "bs.samples_per_day", 10), 10);

    // manual assignment: plan limit applies, null limit means unlimited
    await assignPlan(db, { tenantId, userId, planId: pro, source: "manual" });
    up = await getUserPlan(db, tenantId, userId);
    assert.equal(up.plan?.id, pro);
    assert.equal(limitFor(up, "bs.samples_per_day", 10), 50);
    assert.equal(limitFor(up, "bs.loop", 1), Number.POSITIVE_INFINITY);
    assert.equal((await getUserPlan(db, other, userId)).plan?.key, FREE_PLAN_KEY, "another tenant is unaffected");
    await assert.rejects(assignPlan(db, { tenantId, userId, planId: old, source: "manual" }), /not available/);

    // cancel and expiry both fall back to free
    await cancelSubscription(db, tenantId, up.subscription!.id);
    assert.equal((await getUserPlan(db, tenantId, userId)).plan?.key, FREE_PLAN_KEY);
    await assignPlan(db, { tenantId, userId, planId: pro, source: "manual", periodEnd: new Date(Date.now() + 86_400_000) });
    assert.equal((await getUserPlan(db, tenantId, userId)).plan?.id, pro);
    assert.equal((await getUserPlan(db, tenantId, userId, new Date(Date.now() + 3 * 86_400_000))).plan?.key, FREE_PLAN_KEY, "past its end date");
    await cancelSubscription(db, tenantId, (await getUserPlan(db, tenantId, userId)).subscription!.id);

    // Stripe events
    const started = { eventId: "e1", type: "subscription.started" as const, providerRef: `sub_${run}`, amount: 2900, currency: "USD", userId, planId: pro };
    assert.deepEqual(await applySubscriptionEvents(db, { tenantId, events: [{ ...started, amount: 100 }] }), { started: 0, renewed: 0, canceled: 0, ignored: 1, pastDue: [] });
    assert.equal((await getUserPlan(db, tenantId, userId)).plan?.key, FREE_PLAN_KEY, "a cheaper amount buys nothing");
    assert.equal((await applySubscriptionEvents(db, { tenantId, events: [{ ...started, userId: "nobody" }] })).ignored, 1);

    const now = new Date("2026-12-15T00:00:00Z");
    assert.equal((await applySubscriptionEvents(db, { tenantId, events: [started], now })).started, 1);
    assert.equal((await applySubscriptionEvents(db, { tenantId, events: [started], now })).started, 1, "a repeated event changes nothing");
    const subs = await db.select().from(s.userSubscriptions).where(eq(s.userSubscriptions.tenantId, tenantId));
    assert.equal(subs.filter((x) => x.status === "active").length, 1);

    const end = new Date("2037-01-15T00:00:00Z");
    assert.equal((await applySubscriptionEvents(db, { tenantId, events: [{ eventId: "e2", type: "subscription.renewed", providerRef: `sub_${run}`, periodEnd: end.getTime() }] })).renewed, 1);
    assert.equal((await getUserPlan(db, tenantId, userId)).subscription?.currentPeriodEnd?.getTime(), end.getTime());
    assert.equal((await applySubscriptionEvents(db, { tenantId, events: [{ eventId: "e3", type: "subscription.renewed", providerRef: "sub_unknown", periodEnd: end.getTime() }] })).ignored, 1);

    await applySubscriptionEvents(db, { tenantId, events: [{ eventId: "e4", type: "subscription.canceled", providerRef: `sub_${run}` }] });
    assert.equal((await getUserPlan(db, tenantId, userId)).plan?.key, FREE_PLAN_KEY);
  } finally {
    await db.delete(s.userSubscriptions).where(eq(s.userSubscriptions.userId, userId));
    if (planIds.length) {
      await db.delete(s.planEntitlements).where(inArray(s.planEntitlements.planId, planIds));
      await db.delete(s.plans).where(inArray(s.plans.id, planIds));
    }
    if (createdFree && freeId) await db.delete(s.plans).where(eq(s.plans.id, freeId));
    await db.delete(s.user).where(eq(s.user.id, userId));
    await pool.end();
  }
});
