import { createHmac, timingSafeEqual } from "node:crypto";
import type { PaymentEvent, PaymentGateway } from "./types.ts";

type FetchLike = typeof fetch;
const API = "https://api.stripe.com/v1";
const TOLERANCE_SECONDS = 300;

const need = (config: Record<string, unknown>, key: string): string => {
  const v = config[key];
  if (typeof v !== "string" || !v) throw new Error(`Stripe is not set up: missing ${key}`);
  return v;
};

/** Stripe signs `${timestamp}.${rawBody}` with the endpoint secret. Throws unless a signature matches and is fresh. */
export const verifyStripeSignature = (rawBody: string, header: string | undefined, secret: string, now = Date.now()): void => {
  if (!header) throw new Error("Missing Stripe signature");
  const parts = header.split(",").map((p) => p.split("=") as [string, string]);
  const t = parts.find(([k]) => k === "t")?.[1];
  const sigs = parts.filter(([k]) => k === "v1").map(([, v]) => v);
  if (!t || sigs.length === 0) throw new Error("Malformed Stripe signature");
  if (Math.abs(now / 1000 - Number(t)) > TOLERANCE_SECONDS) throw new Error("Stripe signature is too old");
  const expected = Buffer.from(createHmac("sha256", secret).update(`${t}.${rawBody}`).digest("hex"));
  const ok = sigs.some((s) => {
    const given = Buffer.from(s);
    return given.length === expected.length && timingSafeEqual(given, expected);
  });
  if (!ok) throw new Error("Stripe signature does not match");
};

type StripeObject = {
  id?: string; mode?: string; subscription?: string; customer?: string; payment_intent?: string; amount_total?: number; amount_paid?: number; currency?: string;
  metadata?: Record<string, string>; lines?: { data?: { period?: { end?: number } }[] };
};

/** Drops keys whose value is undefined, so an event only carries what Stripe actually sent. */
const compact = (events: PaymentEvent[]): PaymentEvent[] => events.map((e) => Object.fromEntries(Object.entries(e).filter(([, v]) => v !== undefined)) as PaymentEvent);

export const createStripeGateway = (fetchImpl: FetchLike = fetch, nowFn: () => number = Date.now): PaymentGateway => ({
  provider: "stripe",
  capabilities: { currencies: "any", countries: "any", methods: ["card"], recurring: true, refunds: true },

  async createCheckout(input, config) {
    const body = new URLSearchParams({
      mode: "payment",
      success_url: input.successUrl,
      cancel_url: input.cancelUrl,
      customer_email: input.customerEmail,
      client_reference_id: input.orderId,
      "metadata[order_id]": input.orderId,
      "metadata[tenant_id]": input.tenantId,
      "line_items[0][quantity]": "1",
      "line_items[0][price_data][currency]": input.currency.toLowerCase(),
      "line_items[0][price_data][unit_amount]": String(input.amount),
      "line_items[0][price_data][product_data][name]": input.description,
    });
    const res = await fetchImpl(`${API}/checkout/sessions`, {
      method: "POST",
      headers: { Authorization: `Bearer ${need(config, "secretKey")}`, "Content-Type": "application/x-www-form-urlencoded", "Idempotency-Key": `order-${input.orderId}` },
      body,
    });
    const json = (await res.json()) as { id?: string; url?: string; error?: { message?: string } };
    if (!res.ok || !json.url) throw new Error(`Stripe could not start checkout: ${json.error?.message ?? res.status}`);
    return { kind: "redirect", url: json.url, providerRef: json.id };
  },

  async createSubscriptionCheckout(input, config) {
    const meta = { tenant_id: input.tenantId, user_id: input.userId, plan_id: input.planId };
    const once = input.interval === "one_time";
    const body = new URLSearchParams({
      mode: once ? "payment" : "subscription",
      success_url: input.successUrl,
      cancel_url: input.cancelUrl,
      customer_email: input.customerEmail,
      client_reference_id: input.userId,
      "line_items[0][quantity]": "1",
      "line_items[0][price_data][currency]": input.currency.toLowerCase(),
      "line_items[0][price_data][unit_amount]": String(input.amount),
      "line_items[0][price_data][product_data][name]": input.planName,
    });
    if (!once) body.set("line_items[0][price_data][recurring][interval]", input.interval);
    for (const [k, v] of Object.entries(meta)) {
      body.set(`metadata[${k}]`, v);
      body.set(once ? `payment_intent_data[metadata][${k}]` : `subscription_data[metadata][${k}]`, v);
    }
    const res = await fetchImpl(`${API}/checkout/sessions`, {
      method: "POST",
      headers: { Authorization: `Bearer ${need(config, "secretKey")}`, "Content-Type": "application/x-www-form-urlencoded" },
      body,
    });
    const json = (await res.json()) as { id?: string; url?: string; error?: { message?: string } };
    if (!res.ok || !json.url) throw new Error(`Stripe could not start checkout: ${json.error?.message ?? res.status}`);
    return { kind: "redirect", url: json.url, providerRef: json.id };
  },

  async parseWebhook(rawBody, headers, config) {
    verifyStripeSignature(rawBody, headers["stripe-signature"], need(config, "webhookSecret"), nowFn());
    const event = JSON.parse(rawBody) as { id: string; type: string; data?: { object?: StripeObject } };
    const obj = event.data?.object ?? {};
    const base = { eventId: event.id, orderId: obj.metadata?.order_id, providerRef: obj.id, paymentRef: obj.payment_intent, amount: obj.amount_total, currency: obj.currency?.toUpperCase() };
    if (event.type === "checkout.session.completed" && obj.mode === "subscription") {
      return compact([{ eventId: event.id, type: "subscription.started", providerRef: obj.subscription, customerRef: obj.customer, amount: obj.amount_total, currency: obj.currency?.toUpperCase(), userId: obj.metadata?.user_id, planId: obj.metadata?.plan_id }]);
    }
    // A Single Payment plan: one payment, no renewal. The plan id in the metadata tells it apart from an order.
    if (event.type === "checkout.session.completed" && obj.mode === "payment" && obj.metadata?.plan_id && !obj.metadata?.order_id) {
      return compact([{ eventId: event.id, type: "subscription.started", providerRef: obj.id, customerRef: obj.customer, amount: obj.amount_total, currency: obj.currency?.toUpperCase(), userId: obj.metadata?.user_id, planId: obj.metadata?.plan_id }]);
    }
    if (event.type === "invoice.paid") {
      const end = obj.lines?.data?.[0]?.period?.end;
      return compact([{ eventId: event.id, type: "subscription.renewed", providerRef: obj.subscription, periodEnd: end ? end * 1000 : undefined }]);
    }
    if (event.type === "invoice.payment_failed") return compact([{ eventId: event.id, type: "subscription.payment_failed", providerRef: obj.subscription }]);
    if (event.type === "customer.subscription.deleted") return compact([{ eventId: event.id, type: "subscription.canceled", providerRef: obj.id }]);
    const types: Record<string, PaymentEvent["type"]> = {
      "checkout.session.completed": "payment.succeeded",
      "checkout.session.async_payment_succeeded": "payment.succeeded",
      "checkout.session.async_payment_failed": "payment.failed",
    };
    return compact([{ ...base, type: types[event.type] ?? "ignored" }]);
  },

  async refund(providerRef, amount, config) {
    const body = new URLSearchParams({ payment_intent: providerRef, amount: String(amount) });
    // The key makes a retry after a crash return the same refund instead of paying twice.
    const res = await fetchImpl(`${API}/refunds`, { method: "POST", headers: { Authorization: `Bearer ${need(config, "secretKey")}`, "Content-Type": "application/x-www-form-urlencoded", "Idempotency-Key": `refund-${providerRef}-${amount}` }, body });
    const json = (await res.json()) as { id?: string; error?: { message?: string } };
    if (!res.ok || !json.id) throw new Error(`Stripe refund failed: ${json.error?.message ?? res.status}`);
    return { providerRef: json.id };
  },

  async createPortalSession(customerRef, returnUrl, config) {
    const body = new URLSearchParams({ customer: customerRef, return_url: returnUrl });
    const res = await fetchImpl(`${API}/billing_portal/sessions`, { method: "POST", headers: { Authorization: `Bearer ${need(config, "secretKey")}`, "Content-Type": "application/x-www-form-urlencoded" }, body });
    const json = (await res.json()) as { url?: string; error?: { message?: string } };
    if (!res.ok || !json.url) throw new Error(`Stripe could not open the card page: ${json.error?.message ?? res.status}`);
    return { url: json.url };
  },
});
