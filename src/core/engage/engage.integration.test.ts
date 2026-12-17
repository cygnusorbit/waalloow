import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import { test } from "node:test";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import { createPool } from "mysql2/promise";
import * as s from "../db/schema.ts";
import { makeCleanup } from "../db/test-cleanup.ts";
import { chooseWinner, createRule, listRules, NotificationError, pickNotification, recordEvent, removeRule, ruleStats, setRuleEnabled, clickTarget } from "./notifications.ts";
import { funnelTarget, getFunnel, saveFunnel } from "./funnel.ts";
import { createInboundSecret, handleInbound, listInbound, countNeedsReview, verifySignature, signBody } from "../ghl/inbound.ts";
import { getAlerts, getDashboard, listActivity, saveAlertSettings } from "../insights/insights.ts";

const url = process.env.DATABASE_URL;

const setup = async () => {
  const pool = createPool({ uri: url as string, timezone: "Z", connectionLimit: 4 });
  const db = drizzle(pool, { schema: s, mode: "default" });
  const cleanup = makeCleanup(db);
  const mk = async () => {
    const id = randomUUID();
    await db.insert(s.tenants).values({ id, type: "direct", name: "T" });
    return cleanup.tenant(id);
  };
  /** Removes the tenants this test made, then closes the connection. */
  const end = async () => { await cleanup.run(); await pool.end(); };
  return { end, db, mk };
};

const input = { name: "Nudge", audience: "all" as const, trigger: "always" as const, triggerValue: 0, variants: [{ text: "A", ctaLabel: "Go", href: "/app/plan" }, { text: "B", ctaLabel: "Go", href: "https://example.com/b" }], frequencyHours: 24, startsAt: null, endsAt: null };

test("Notifications: pick, frequency cap, dismiss, stats, winner, isolation", { skip: !url }, async () => {
  const { end, db, mk } = await setup();
  try {
    const t1 = await mk();
    const t2 = await mk();
    const id = await createRule(db, t1, input);
    const c = { userId: "u1", isPaid: false, credits: 5, accountCreatedAt: new Date() };
    assert.equal(await pickNotification(db, t1, c), null, "new rules are off until switched on");
    await setRuleEnabled(db, t1, id, true);
    const shown = await pickNotification(db, t1, c);
    assert.ok(shown);
    assert.equal((await pickNotification(db, t1, c))?.variantKey, shown.variantKey, "same person, same message");
    assert.equal((await pickNotification(db, t2, c)), null, "another tenant sees nothing");
    const [rule] = await listRules(db, t1);
    assert.equal((await ruleStats(db, t1, rule!)).reduce((n, v) => n + v.views, 0), 1, "one view per window");
    assert.equal(await pickNotification(db, t1, { ...c, record: false, userId: "u-preview" }) !== null, true);
    assert.equal((await ruleStats(db, t1, rule!)).reduce((n, v) => n + v.views, 0), 1, "preview is not counted");
    await recordEvent(db, t1, id, shown.variantKey, "click", "u1");
    await recordEvent(db, t1, id, shown.variantKey, "dismiss", "u1");
    assert.equal(await pickNotification(db, t1, c), null, "dismissed: hidden within the window");
    const later = await pickNotification(db, t1, { ...c, now: new Date(Date.now() + 25 * 3_600_000) });
    assert.ok(later, "shows again after the window");
    const st = (await ruleStats(db, t1, rule!)).find((v) => v.key === shown.variantKey)!;
    assert.deepEqual([st.clicks, st.dismissals], [1, 1]);
    assert.equal(await clickTarget(db, t1, id, shown.variantKey), rule!.variants.find((v) => v.key === shown.variantKey)!.href);
    assert.equal(await clickTarget(db, t2, id, shown.variantKey), null);
    await chooseWinner(db, t1, id, "b");
    const [after] = await listRules(db, t1);
    assert.deepEqual(after!.variants.map((v) => v.key), ["b"], "the test ends with one message kept, keeping its key so past counts stay");
    assert.equal(after!.variants[0]!.text, "B");
    await removeRule(db, t1, id);
    assert.equal((await listRules(db, t1)).length, 0);
    await assert.rejects(createRule(db, t1, { ...input, name: "" }), NotificationError);
  } finally {
    await end();
  }
});

test("Funnel redirects: save, read, tenant isolation, bad link refused", { skip: !url }, async () => {
  const { end, db, mk } = await setup();
  try {
    const t1 = await mk();
    const t2 = await mk();
    assert.equal(await funnelTarget(db, t1, "afterPurchase"), null);
    await saveFunnel(db, t1, { afterOptin: "/app", afterPurchase: "https://example.com/thanks", afterUnsubscribe: "", limitReached: "/app/credits" });
    assert.equal(await funnelTarget(db, t1, "afterPurchase"), "https://example.com/thanks");
    assert.equal(await funnelTarget(db, t1, "afterUnsubscribe"), null);
    assert.equal((await getFunnel(db, t2)).afterPurchase, "");
    await assert.rejects(saveFunnel(db, t1, { afterOptin: "javascript:alert(1)", afterPurchase: "", afterUnsubscribe: "", limitReached: "" }));
  } finally {
    await end();
  }
});

test("Insights: dashboard numbers, activity, alerts", { skip: !url }, async () => {
  const { end, db, mk } = await setup();
  const key = randomBytes(32);
  try {
    const t = await mk();
    const t2 = await mk();
    const now = new Date();
    const old = new Date(now.getTime() - 40 * 86_400_000);
    const order = (over: Record<string, unknown>) => ({ id: randomUUID(), tenantId: t, userId: "u", currency: "USD", subtotal: 1000, total: 1000, status: "paid", ...over }) as typeof s.orders.$inferInsert;
    await db.insert(s.orders).values([order({}), order({ total: 500, subtotal: 500 }), order({ status: "refunded" }), order({ createdAt: old }), { ...order({ total: 9999 }), tenantId: t2 }]);
    const d = await getDashboard(db, t, 30, now);
    assert.deepEqual(d.revenue, [{ currency: "USD", total: 1500 }]);
    assert.equal(d.paidOrders, 2);
    assert.equal(d.refundedOrders, 1);
    assert.equal((await getDashboard(db, t, 90, now)).paidOrders, 3, "wider range includes the older order");
    await assert.rejects(getDashboard(db, t, 5, now));
    assert.ok((await listActivity(db, t, 10)).some((a) => a.kind === "order"));
    assert.deepEqual(await getAlerts(db, t, key, now), []);
    await db.insert(s.jobs).values({ id: randomUUID(), tenantId: t, type: "x", status: "failed" } as typeof s.jobs.$inferInsert);
    const alerts = await getAlerts(db, t, key, now);
    assert.deepEqual(alerts.map((a) => a.key), ["jobs"]);
    await saveAlertSettings(db, t, { aiBudgetPercent: "80", failedWebhooks: "1", failedJobs: "0", failedAiCalls: "5" });
    assert.deepEqual(await getAlerts(db, t, key, now), [], "0 turns an alert off");
    assert.deepEqual(await getAlerts(db, t2, key, now), []);
  } finally {
    await end();
  }
});

test("GHL inbound: signature, idempotency, unsubscribe, review, invalid", { skip: !url }, async () => {
  const { end, db, mk } = await setup();
  const key = randomBytes(32);
  try {
    const t = await mk();
    const t2 = await mk();
    const body = JSON.stringify({ webhookId: "w1" });
    assert.equal(await verifySignature(db, t, key, body, null), false, "no secret yet");
    const secret = await createInboundSecret(db, t, key);
    assert.equal(await verifySignature(db, t, key, body, signBody(secret, body)), true);
    assert.equal(await verifySignature(db, t, key, body, signBody("wrong", body)), false);
    assert.equal(await verifySignature(db, t, key, body, null), false);
    assert.equal(await verifySignature(db, t2, key, body, signBody(secret, body)), false, "secret belongs to one tenant");

    const unsub = { webhookId: "w1", type: "ContactDndUpdate", email: "Person@Example.com", dnd: true };
    assert.equal((await handleInbound(db, t, unsub)).result, "unsubscribed");
    assert.equal((await handleInbound(db, t, unsub)).result, "duplicate", "same webhookId is handled once");
    const sup = await db.select().from(s.emailSuppressions).where(eq(s.emailSuppressions.tenantId, t));
    assert.deepEqual(sup.map((r) => r.email), ["person@example.com"]);
    assert.equal((await db.select().from(s.emailSuppressions).where(eq(s.emailSuppressions.tenantId, t2))).length, 0);
    assert.equal((await handleInbound(db, t, { webhookId: "w2", type: "ContactDndUpdate", email: "x@y.co", dnd: false })).result, "ignored");
    assert.equal((await handleInbound(db, t, { webhookId: "w3", type: "ContactDelete", email: "z@y.co" })).result, "needs_review");
    assert.equal(await countNeedsReview(db, t), 1);
    assert.equal((await handleInbound(db, t, { webhookId: "w4", type: "Unsubscribe", email: "not-an-email" })).result, "invalid");
    assert.equal((await handleInbound(db, t, { webhookId: "w4", type: "Unsubscribe", email: "ok@y.co" })).result, "unsubscribed", "an invalid call did not use up the id");
    assert.equal((await handleInbound(db, t, "nope")).result, "invalid");
    assert.equal((await listInbound(db, t, 50)).length, 4);
  } finally {
    await end();
  }
});
