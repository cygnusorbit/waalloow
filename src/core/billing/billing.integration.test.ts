import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { and, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import { createPool } from "mysql2/promise";
import * as s from "../db/schema.ts";
import { getBalance } from "../payments/ledger.ts";
import { fulfillCreditOrder, saveCreditSettings, startCreditPurchase } from "../payments/credit-packs.ts";
import { applyPaymentEvents } from "../payments/webhook.ts";
import type { PaymentGateway } from "../payments/types.ts";
import { saveGeneralSettings, EMPTY_GENERAL } from "../settings/platform-settings.ts";
import { createLocalStorage } from "../storage/local.ts";
import { applySubscriptionEvents } from "../subscriptions/webhook.ts";
import { assignPlan, getUserPlan } from "../subscriptions/service.ts";
import { addRedirect, listRedirects, removeRedirect, resolveRedirect, validateRedirect } from "../site/redirects.ts";
import { getBrandFlags, removeBrandImage, saveBrandImage } from "../site/brand.ts";
import { getLegalPage, saveLegalPages, starterText } from "../site/legal-pages.ts";
import { getSeo, saveSeo } from "../site/seo.ts";
import { checkCoupon, CouponError, createCoupon, redeemCoupon, validateCoupon } from "./coupons.ts";
import { getInvoiceFor, issueInvoice, listInvoicesFor } from "./invoices.ts";
import { refundOrder, RefundError } from "./refunds.ts";
import { getBillingSettings, saveBillingSettings } from "./settings.ts";

const url = process.env.DATABASE_URL;
const coupon = (code: string, o: Partial<Parameters<typeof validateCoupon>[0]> = {}) => validateCoupon({ code, kind: "percent", value: "20", currency: "", maxUses: "", expires: "", ...o });

test("billing: invoices, coupons, refunds, failed payments, redirects, pages (tenant-safe)", { skip: !url }, async () => {
  const pool = createPool({ uri: url as string, timezone: "Z", connectionLimit: 8, flags: ["FOUND_ROWS"] });
  const db = drizzle(pool, { schema: s, mode: "default" }) as never;
  const raw = drizzle(pool, { schema: s, mode: "default" });
  const key = randomBytes(32);
  const run = randomUUID().slice(0, 8);
  const [tA, tB] = [randomUUID(), randomUUID()];
  const [uA, uB, uC] = [`bu-a-${run}`, `bu-b-${run}`, `bu-c-${run}`];
  const dir = await mkdtemp(path.join(tmpdir(), "billing-"));
  const planIds: string[] = [];
  try {
    await raw.insert(s.tenants).values([{ id: tA, type: "direct", name: "A" }, { id: tB, type: "direct", name: "B" }]);
    await raw.insert(s.user).values([uA, uB, uC].map((id) => ({ id, name: id, email: `${id}@example.test`, emailVerified: true })));
    await saveGeneralSettings(db, tA, { ...EMPTY_GENERAL, invoicePrefix: "WLW" });

    // ---- coupons: checks, atomic last use, tenant-safe
    const c = await createCoupon(db, tA, coupon("SPRING20", { maxUses: "1" }));
    await assert.rejects(createCoupon(db, tA, coupon("SPRING20")), CouponError, "duplicate code");
    await createCoupon(db, tB, coupon("SPRING20"));
    assert.equal((await checkCoupon(db, tA, "spring20", "USD", 1000)).discount, 200);
    await assert.rejects(checkCoupon(db, tA, "NOPE", "USD", 1000), CouponError);
    await createCoupon(db, tA, coupon("FIXED5", { kind: "fixed", value: "5", currency: "THB" }));
    await assert.rejects(checkCoupon(db, tA, "FIXED5", "USD", 1000), /different currency/);
    const race = await Promise.all(Array.from({ length: 5 }, () => redeemCoupon(db, tA, c)));
    assert.equal(race.filter(Boolean).length, 1, "only one of five can take the single use");
    await assert.rejects(checkCoupon(db, tA, "SPRING20", "USD", 1000), /used up/);
    assert.equal((await checkCoupon(db, tB, "SPRING20", "USD", 1000)).discount, 200, "tenant B has its own");

    // ---- buying a pack with a coupon, then paying: invoice, credits
    await saveCreditSettings(db, tA, key, { currency: "USD", bundlesText: "Small, 10, 10.00" });
    await createCoupon(db, tA, coupon("TEN", { value: "10" }));
    const deps = { db, secretsKey: key, baseUrl: "http://x.test" };
    const buy = await startCreditPurchase(deps, { tenantId: tA, userId: uA, bundleId: "small", couponCode: "ten" });
    assert.equal(buy.total, 900, "10.00 less 10%");
    const [order] = await raw.select().from(s.orders).where(eq(s.orders.id, buy.orderId));
    assert.deepEqual([order?.couponCode, order?.discount, order?.subtotal, order?.total], ["TEN", 100, 900, 900]);
    const [used] = await raw.select().from(s.coupons).where(and(eq(s.coupons.tenantId, tA), eq(s.coupons.code, "TEN")));
    assert.equal(used?.used, 1);
    await assert.rejects(startCreditPurchase(deps, { tenantId: tA, userId: uA, bundleId: "small", couponCode: "TEN-NOPE" }), CouponError);
    assert.equal((await raw.select().from(s.orders).where(eq(s.orders.userId, uA))).length, 1, "a bad coupon creates no order");

    assert.equal(await issueInvoice(db, tA, buy.orderId), null, "no invoice for an unpaid order");
    // pay it through the webhook path: the payment reference is kept
    const paid = await applyPaymentEvents(raw as never, {
      provider: "manual", tenantId: tA, events: [{ eventId: "e1", type: "payment.succeeded", orderId: buy.orderId, amount: 900, currency: "USD", paymentRef: "pi_123" }],
      markPaid: async (id) => { await raw.update(s.orders).set({ status: "paid" }).where(eq(s.orders.id, id)); await fulfillCreditOrder(db, tA, id); },
    });
    assert.equal(paid.paid, 1);
    const [pay] = await raw.select().from(s.payments).where(eq(s.payments.orderId, buy.orderId));
    assert.equal(pay?.paymentRef, "pi_123");
    assert.equal(await getBalance(db, tA, uA), 10);

    // ---- invoices: one per order, running numbers, tenant-safe, customer sees only their own
    const first = await issueInvoice(db, tA, buy.orderId);
    assert.deepEqual([first?.number, first?.created], ["WLW-000001", true]);
    assert.deepEqual([(await issueInvoice(db, tA, buy.orderId))?.number, (await issueInvoice(db, tA, buy.orderId))?.created], ["WLW-000001", false]);
    assert.equal(await issueInvoice(db, tB, buy.orderId), null, "another tenant cannot invoice it");
    const extra: string[] = [];
    for (let i = 0; i < 4; i++) {
      const id = randomUUID();
      extra.push(id);
      await raw.insert(s.orders).values({ id, tenantId: tA, userId: uB, status: "paid", kind: "backdrop", currency: "USD", subtotal: 499, total: 499, idempotencyKey: `k-${id}` });
    }
    const numbers = await Promise.all(extra.map((id) => issueInvoice(db, tA, id)));
    assert.deepEqual(numbers.map((n) => n?.number).sort(), ["WLW-000002", "WLW-000003", "WLW-000004", "WLW-000005"], "four at once, no gaps and no repeats");
    const mine = await listInvoicesFor(db, tA, uA);
    assert.deepEqual(mine.map((i) => [i.number, i.total]), [["WLW-000001", 900]]);
    assert.equal((await getInvoiceFor(db, tA, uB, mine[0]!.id)), null, "not another customer's");
    assert.equal((await getInvoiceFor(db, tB, uA, mine[0]!.id)), null, "not another tenant's");
    assert.ok(await getInvoiceFor(db, tA, uA, mine[0]!.id));

    // ---- refunds: gateway asked once with the payment reference; credits taken back up to what is left; invoice void; repeat refused
    await raw.update(s.payments).set({ provider: "stripe", providerRef: "cs_1", status: "succeeded" }).where(eq(s.payments.orderId, buy.orderId));
    const calls: [string, number][] = [];
    const gateway: PaymentGateway = {
      provider: "stripe", capabilities: { currencies: "any", countries: "any", methods: ["card"], recurring: true, refunds: true },
      createCheckout: async () => ({ kind: "redirect", url: "x" }), parseWebhook: async () => [],
      refund: async (ref, amount) => { calls.push([ref, amount]); return { providerRef: "re_1" }; },
    };
    const rdeps = { db, onlineGateway: async () => ({ gateway, config: {} }) };
    await raw.insert(s.creditLedger).values({ id: randomUUID(), tenantId: tA, userId: uA, delta: -7, reason: "loop", idempotencyKey: `loop-${run}` });
    assert.equal(await getBalance(db, tA, uA), 3, "10 bought, 7 spent");
    const noGateway = { db, onlineGateway: async () => null };
    await assert.rejects(refundOrder(noGateway, { tenantId: tA, orderId: buy.orderId, actorId: "m" }), /not switched on/);
    await assert.rejects(refundOrder(rdeps, { tenantId: tB, orderId: buy.orderId, actorId: "m" }), RefundError, "another tenant");
    const done = await refundOrder(rdeps, { tenantId: tA, orderId: buy.orderId, actorId: "master" });
    assert.deepEqual(calls, [["pi_123", 900]]);
    assert.equal(done.creditsTaken, 3, "only the 3 left are taken, never below zero");
    assert.equal(await getBalance(db, tA, uA), 0);
    const [after] = await raw.select().from(s.orders).where(eq(s.orders.id, buy.orderId));
    assert.equal(after?.status, "refunded");
    assert.equal((await raw.select().from(s.invoices).where(eq(s.invoices.orderId, buy.orderId)))[0]?.status, "void");
    assert.equal((await raw.select().from(s.auditLog).where(and(eq(s.auditLog.tenantId, tA), eq(s.auditLog.action, "order.refund")))).length, 1);
    await assert.rejects(refundOrder(rdeps, { tenantId: tA, orderId: buy.orderId, actorId: "m" }), /already refunded/);
    assert.equal(calls.length, 1, "no second call to the gateway");

    // old payment without a reference, and a payment made elsewhere
    const [o2, o3] = [extra[0]!, extra[1]!];
    for (const id of [o2, o3]) await raw.insert(s.payments).values({ id: randomUUID(), tenantId: tA, orderId: id, provider: "stripe", providerRef: `cs-${id}`, status: "succeeded", amount: 499, currency: "USD" });
    await assert.rejects(refundOrder(rdeps, { tenantId: tA, orderId: o2, actorId: "m" }), /no provider reference/);
    await refundOrder(rdeps, { tenantId: tA, orderId: o2, actorId: "m", elsewhere: true });
    assert.equal(calls.length, 1, "elsewhere never calls the gateway");
    await assert.rejects(refundOrder(rdeps, { tenantId: tA, orderId: randomUUID(), actorId: "m" }), /not found/);
    const failing: PaymentGateway = { ...gateway, refund: async () => { throw new Error("Stripe refund failed: nope"); } };
    await raw.update(s.payments).set({ paymentRef: "pi_x" }).where(eq(s.payments.orderId, o3));
    await assert.rejects(refundOrder({ db, onlineGateway: async () => ({ gateway: failing, config: {} }) }, { tenantId: tA, orderId: o3, actorId: "m" }), /nope/);
    assert.equal((await raw.select().from(s.orders).where(eq(s.orders.id, o3)))[0]?.status, "paid", "a failed gateway call changes nothing");

    // ---- failed renewal: plan runs through the grace period, then stops; a good renewal restores it; repeats do not extend it
    const mk = async (k: string) => { const id = randomUUID(); planIds.push(id); await raw.insert(s.plans).values({ id, key: `${k}-${run}`, name: k, priceAmount: 2900, priceCurrency: "USD", billingInterval: "month" }); return id; };
    const pro = await mk("pro");
    const [free] = await raw.select().from(s.plans).where(eq(s.plans.key, "free"));
    if (!free) { const id = randomUUID(); planIds.push(id); await raw.insert(s.plans).values({ id, key: "free", name: "Free" }); }
    const now = new Date("2026-12-15T00:00:00Z");
    await assignPlan(db, { tenantId: tA, userId: uC, planId: pro, source: "stripe", externalId: `sub_${run}`, customerRef: "cus_1", periodEnd: new Date("2026-12-20T00:00:00Z") });
    assert.equal((await getUserPlan(db, tA, uC, now)).plan?.id, pro);
    const failedEv = [{ eventId: "f1", type: "subscription.payment_failed" as const, providerRef: `sub_${run}` }];
    const r1 = await applySubscriptionEvents(db, { tenantId: tA, events: failedEv, now, graceDays: 7 });
    assert.deepEqual([r1.pastDue.length, r1.pastDue[0]?.userId], [1, uC]);
    assert.equal(r1.pastDue[0]?.graceUntil.toISOString(), "2026-12-22T00:00:00.000Z");
    const r2 = await applySubscriptionEvents(db, { tenantId: tA, events: failedEv, now: new Date("2026-12-18T00:00:00Z"), graceDays: 7 });
    assert.deepEqual([r2.pastDue.length, r2.ignored], [0, 1], "a retry of the same failure sends no second email and does not extend the grace");
    assert.equal((await getUserPlan(db, tA, uC, new Date("2026-12-21T00:00:00Z"))).plan?.id, pro, "still on the plan inside the grace period, even past the old period end");
    assert.equal((await getUserPlan(db, tA, uC, new Date("2026-12-23T00:00:00Z"))).plan?.key, "free", "grace over: back to free");
    await applySubscriptionEvents(db, { tenantId: tA, events: [{ eventId: "r1", type: "subscription.renewed", providerRef: `sub_${run}`, periodEnd: Date.parse("2027-01-20T00:00:00Z") }], now });
    const [sub] = await raw.select().from(s.userSubscriptions).where(eq(s.userSubscriptions.userId, uC));
    assert.deepEqual([sub?.status, sub?.graceUntil, sub?.customerRef], ["active", null, "cus_1"]);
    assert.equal((await getUserPlan(db, tA, uC, new Date("2026-12-23T00:00:00Z"))).plan?.id, pro);
    assert.equal((await applySubscriptionEvents(db, { tenantId: tB, events: failedEv, now, graceDays: 7 })).pastDue.length, 0, "another tenant cannot touch it");
    assert.deepEqual(await getBillingSettings(db, tA, key), { graceDays: 7 });
    await saveBillingSettings(db, tA, { graceDays: 3 }, key);
    assert.equal((await getBillingSettings(db, tA, key)).graceDays, 3);

    // ---- redirects: exact match, trailing slash, tenant-safe, removable
    await addRedirect(db, tA, validateRedirect({ fromPath: "/old", toUrl: "/new", permanent: true }));
    await addRedirect(db, tA, validateRedirect({ fromPath: "/tmp/page", toUrl: "https://x.test/y", permanent: false }));
    await assert.rejects(addRedirect(db, tA, validateRedirect({ fromPath: "/old", toUrl: "/other", permanent: true })), /already a redirect/);
    assert.deepEqual(await resolveRedirect(db, tA, "/old"), { to: "/new", status: 301 });
    assert.deepEqual(await resolveRedirect(db, tA, "/old/"), { to: "/new", status: 301 });
    assert.deepEqual(await resolveRedirect(db, tA, "/tmp/page"), { to: "https://x.test/y", status: 302 });
    assert.equal(await resolveRedirect(db, tB, "/old"), null);
    assert.equal(await resolveRedirect(db, tA, "/missing"), null);
    const [rd] = await listRedirects(db, tA);
    await removeRedirect(db, tB, rd!.id);
    assert.equal((await listRedirects(db, tA)).length, 2, "another tenant cannot remove it");
    await removeRedirect(db, tA, rd!.id);
    assert.equal((await listRedirects(db, tA)).length, 1);

    // ---- legal pages, SEO and pictures are kept side by side in one settings row without erasing each other
    const who = { name: "Acme", email: "a@acme.test" };
    assert.equal((await getLegalPage(db, tA, "privacy", who)).custom, false);
    await saveLegalPages(db, tA, { privacy: "Privacy\n\nOur own words.", terms: starterText("terms", who).replace(/\n/g, "\r\n"), cookies: "", generated: "" }, who);
    assert.deepEqual([(await getLegalPage(db, tA, "privacy", who)).custom, (await getLegalPage(db, tA, "terms", who)).custom], [true, false], "starter wording sent back unchanged stays starter");
    await saveSeo(db, tA, { title: "Acme", description: "d", imageUrl: "", indexing: false });
    assert.equal((await getSeo(db, tA)).indexing, false);
    assert.equal((await getSeo(db, tB)).indexing, true, "default for another tenant");
    const storage = createLocalStorage(dir);
    const png = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(16)]);
    await saveBrandImage(db, storage, tA, "logo", png);
    assert.equal((await getBrandFlags(db, tA)).logo, "image/png");
    assert.deepEqual(await storage.get(tA, "branding/logo"), png);
    assert.equal(await storage.get(tB, "branding/logo"), null);
    assert.equal((await getLegalPage(db, tA, "privacy", who)).custom, true, "the picture did not erase the legal text");
    assert.equal((await getSeo(db, tA)).title, "Acme", "or the SEO settings");
    await removeBrandImage(db, storage, tA, "logo");
    assert.equal((await getBrandFlags(db, tA)).logo, undefined);
    assert.equal(await storage.get(tA, "branding/logo"), null);
  } finally {
    for (const t of [tA, tB]) {
      for (const tbl of [s.coupons, s.redirects, s.invoices, s.payments, s.orders, s.creditLedger, s.userSubscriptions, s.auditLog, s.tenantConfig, s.tenantSettings] as const) {
        await raw.delete(tbl).where(eq((tbl as unknown as { tenantId: never }).tenantId, t)).catch(() => undefined);
      }
    }
    for (const id of planIds) await raw.delete(s.plans).where(eq(s.plans.id, id)).catch(() => undefined);
    await raw.delete(s.user).where(eq(s.user.id, uA)).catch(() => undefined);
    await raw.delete(s.user).where(eq(s.user.id, uB)).catch(() => undefined);
    await raw.delete(s.user).where(eq(s.user.id, uC)).catch(() => undefined);
    await raw.delete(s.tenants).where(eq(s.tenants.id, tA)).catch(() => undefined);
    await raw.delete(s.tenants).where(eq(s.tenants.id, tB)).catch(() => undefined);
    await rm(dir, { recursive: true, force: true });
    await pool.end();
  }
});
