import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { test } from "node:test";
import { createStripeGateway, verifyStripeSignature } from "./stripe.ts";

const secret = "whsec_test";
const now = 1_800_000_000_000;
const sign = (body: string, t = now / 1000, s = secret) => `t=${t},v1=${createHmac("sha256", s).update(`${t}.${body}`).digest("hex")}`;

test("signature: valid passes; wrong secret, tampered body, old timestamp, junk fail", () => {
  const body = '{"id":"evt_1"}';
  verifyStripeSignature(body, sign(body), secret, now);
  assert.throws(() => verifyStripeSignature(body, sign(body, now / 1000, "other"), secret, now));
  assert.throws(() => verifyStripeSignature(body + " ", sign(body), secret, now));
  assert.throws(() => verifyStripeSignature(body, sign(body, now / 1000 - 1000), secret, now));
  assert.throws(() => verifyStripeSignature(body, "garbage", secret, now));
  assert.throws(() => verifyStripeSignature(body, undefined, secret, now));
});

test("webhook: completed checkout becomes payment.succeeded for our order", async () => {
  const body = JSON.stringify({ id: "evt_9", type: "checkout.session.completed", data: { object: { id: "cs_1", amount_total: 4900, currency: "usd", metadata: { order_id: "o-1" } } } });
  const g = createStripeGateway(fetch, () => now);
  const ev = await g.parseWebhook(body, { "stripe-signature": sign(body) }, { webhookSecret: secret });
  assert.deepEqual(ev, [{ eventId: "evt_9", type: "payment.succeeded", orderId: "o-1", providerRef: "cs_1", amount: 4900, currency: "USD" }]);
  const other = JSON.stringify({ id: "evt_10", type: "customer.created", data: { object: {} } });
  assert.equal((await g.parseWebhook(other, { "stripe-signature": sign(other) }, { webhookSecret: secret }))[0]?.type, "ignored");
  await assert.rejects(g.parseWebhook(body, { "stripe-signature": sign(body, now / 1000, "bad") }, { webhookSecret: secret }));
});

test("checkout: sends the amount in minor units and returns the redirect", async () => {
  let seen: { url: string; body: string; auth: string } | undefined;
  const fake = (async (url: string, init: RequestInit) => {
    seen = { url, body: String(init.body), auth: (init.headers as Record<string, string>).Authorization! };
    return new Response(JSON.stringify({ id: "cs_7", url: "https://checkout.stripe.com/c/pay/cs_7" }), { status: 200 });
  }) as unknown as typeof fetch;
  const r = await createStripeGateway(fake).createCheckout(
    { tenantId: "t", orderId: "o-1", amount: 4900, currency: "USD", customerEmail: "a@b.co", description: "Backdrop", successUrl: "https://x/ok", cancelUrl: "https://x/no" },
    { secretKey: "sk_test_1" },
  );
  assert.deepEqual(r, { kind: "redirect", url: "https://checkout.stripe.com/c/pay/cs_7", providerRef: "cs_7" });
  assert.equal(seen?.auth, "Bearer sk_test_1");
  assert.ok(seen?.body.includes("unit_amount%5D=4900") || seen?.body.includes("unit_amount]=4900"));
  assert.ok(seen?.body.includes("currency%5D=usd") || seen?.body.includes("currency]=usd"));
  await assert.rejects(createStripeGateway(fake).createCheckout({ tenantId: "t", orderId: "o", amount: 1, currency: "USD", customerEmail: "a@b.co", description: "x", successUrl: "u", cancelUrl: "u" }, {}), /not set up/);
});

test("subscription checkout: recurring price, and our ids ride along as metadata", async () => {
  let body = "";
  const fake = (async (_u: string, init: RequestInit) => {
    body = String(init.body);
    return new Response(JSON.stringify({ id: "cs_s", url: "https://checkout.stripe.com/c/pay/cs_s" }), { status: 200 });
  }) as unknown as typeof fetch;
  const r = await createStripeGateway(fake).createSubscriptionCheckout!(
    { tenantId: "t1", userId: "u1", planId: "p1", planName: "Pro", amount: 2900, currency: "USD", interval: "year", customerEmail: "a@b.co", successUrl: "https://x/ok", cancelUrl: "https://x/no" },
    { secretKey: "sk_test_1" },
  );
  assert.equal(r.kind, "redirect");
  const p = new URLSearchParams(body);
  assert.equal(p.get("mode"), "subscription");
  assert.equal(p.get("line_items[0][price_data][recurring][interval]"), "year");
  assert.equal(p.get("line_items[0][price_data][unit_amount]"), "2900");
  assert.equal(p.get("metadata[user_id]"), "u1");
  assert.equal(p.get("subscription_data[metadata][plan_id]"), "p1");
});

test("Single Payment checkout: one payment, no recurring price; its completion starts the plan", async () => {
  let body = "";
  const fake = (async (_u: string, init: RequestInit) => {
    body = String(init.body);
    return new Response(JSON.stringify({ id: "cs_o", url: "https://checkout.stripe.com/c/pay/cs_o" }), { status: 200 });
  }) as unknown as typeof fetch;
  await createStripeGateway(fake).createSubscriptionCheckout!(
    { tenantId: "t1", userId: "u1", planId: "p1", planName: "Lifetime", amount: 4900, currency: "USD", interval: "one_time", customerEmail: "a@b.co", successUrl: "https://x/ok", cancelUrl: "https://x/no" },
    { secretKey: "sk_test_1" },
  );
  const p = new URLSearchParams(body);
  assert.equal(p.get("mode"), "payment");
  assert.equal(p.get("line_items[0][price_data][recurring][interval]"), null);
  assert.equal(p.get("payment_intent_data[metadata][plan_id]"), "p1");
  const g = createStripeGateway(fetch, () => now);
  const ev = JSON.stringify({ id: "evt_1", type: "checkout.session.completed", data: { object: { id: "cs_o", mode: "payment", amount_total: 4900, currency: "usd", metadata: { user_id: "u1", plan_id: "p1" } } } });
  assert.deepEqual(await g.parseWebhook(ev, { "stripe-signature": sign(ev) }, { webhookSecret: secret }), [
    { eventId: "evt_1", type: "subscription.started", providerRef: "cs_o", amount: 4900, currency: "USD", userId: "u1", planId: "p1" },
  ]);
});

test("webhook: subscription start, renewal and cancellation are told apart from one-off payments", async () => {
  const g = createStripeGateway(fetch, () => now);
  const run = async (type: string, object: unknown) => {
    const body = JSON.stringify({ id: `evt_${type}`, type, data: { object } });
    return g.parseWebhook(body, { "stripe-signature": sign(body) }, { webhookSecret: secret });
  };
  assert.deepEqual(await run("checkout.session.completed", { id: "cs_1", mode: "subscription", subscription: "sub_1", amount_total: 2900, currency: "usd", metadata: { user_id: "u1", plan_id: "p1" } }), [
    { eventId: "evt_checkout.session.completed", type: "subscription.started", providerRef: "sub_1", amount: 2900, currency: "USD", userId: "u1", planId: "p1" },
  ]);
  assert.deepEqual(await run("invoice.paid", { subscription: "sub_1", lines: { data: [{ period: { end: 1_900_000_000 } }] } }), [
    { eventId: "evt_invoice.paid", type: "subscription.renewed", providerRef: "sub_1", periodEnd: 1_900_000_000_000 },
  ]);
  assert.deepEqual(await run("customer.subscription.deleted", { id: "sub_1" }), [{ eventId: "evt_customer.subscription.deleted", type: "subscription.canceled", providerRef: "sub_1" }]);
});

test("webhook: payment reference, customer, and failed renewals are carried through", async () => {
  const g = createStripeGateway(fetch, () => now);
  const run = async (type: string, object: unknown) => {
    const body = JSON.stringify({ id: `evt_${type}`, type, data: { object } });
    return g.parseWebhook(body, { "stripe-signature": sign(body) }, { webhookSecret: secret });
  };
  const paid = await run("checkout.session.completed", { id: "cs_1", mode: "payment", payment_intent: "pi_9", amount_total: 500, currency: "usd", metadata: { order_id: "o-1" } });
  assert.equal(paid[0]?.paymentRef, "pi_9");
  const started = await run("checkout.session.completed", { id: "cs_2", mode: "subscription", subscription: "sub_1", customer: "cus_7", amount_total: 2900, currency: "usd", metadata: { user_id: "u1", plan_id: "p1" } });
  assert.equal(started[0]?.customerRef, "cus_7");
  assert.deepEqual(await run("invoice.payment_failed", { subscription: "sub_1" }), [{ eventId: "evt_invoice.payment_failed", type: "subscription.payment_failed", providerRef: "sub_1" }]);
});

test("refund: sends the payment and amount with a key that makes a retry safe", async () => {
  let seen: { body: string; key: string } | undefined;
  const fake = (async (_u: string, init: RequestInit) => {
    seen = { body: String(init.body), key: (init.headers as Record<string, string>)["Idempotency-Key"]! };
    return new Response(JSON.stringify({ id: "re_1" }), { status: 200 });
  }) as unknown as typeof fetch;
  const r = await createStripeGateway(fake).refund!("pi_9", 500, { secretKey: "sk" });
  assert.equal(r.providerRef, "re_1");
  assert.equal(new URLSearchParams(seen?.body).get("payment_intent"), "pi_9");
  assert.equal(seen?.key, "refund-pi_9-500");
  const bad = (async () => new Response(JSON.stringify({ error: { message: "nope" } }), { status: 400 })) as unknown as typeof fetch;
  await assert.rejects(createStripeGateway(bad).refund!("pi_9", 500, { secretKey: "sk" }), /nope/);
});

test("card page: asks Stripe for a portal session for this customer and returns its address", async () => {
  let body = "";
  let url = "";
  const fake = (async (u: string, init: RequestInit) => {
    url = u;
    body = String(init.body);
    return new Response(JSON.stringify({ url: "https://billing.stripe.com/p/session/x" }), { status: 200 });
  }) as unknown as typeof fetch;
  const r = await createStripeGateway(fake).createPortalSession!("cus_7", "https://x.test/app/payment-method", { secretKey: "sk" });
  assert.equal(r.url, "https://billing.stripe.com/p/session/x");
  assert.ok(url.endsWith("/billing_portal/sessions"));
  assert.equal(new URLSearchParams(body).get("customer"), "cus_7");
  const bad = (async () => new Response(JSON.stringify({ error: { message: "No configuration" } }), { status: 400 })) as unknown as typeof fetch;
  await assert.rejects(createStripeGateway(bad).createPortalSession!("cus_7", "https://x", { secretKey: "sk" }), /No configuration/);
});
