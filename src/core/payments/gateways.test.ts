import assert from "node:assert/strict";
import { test } from "node:test";
import { getGateway, gatewaysFor, registerGateway } from "./gateways.ts";
import { UnknownGatewayError, type PaymentGateway } from "./types.ts";

test("manual gateway is always available and gives payment instructions", async () => {
  const g = getGateway("manual");
  const res = await g.createCheckout(
    { tenantId: "t", orderId: "o1", amount: 100, currency: "USD", customerEmail: "a@b.c", description: "x", successUrl: "s", cancelUrl: "c" },
    { instructions: "Pay to account 123" },
  );
  assert.equal(res.kind, "manual");
  assert.ok(res.kind === "manual" && res.instructions.includes("o1"));
});

test("unknown provider throws a clear error", () => {
  assert.throws(() => getGateway("nope"), UnknownGatewayError);
});

test("gateways are filtered by currency and country", () => {
  const thbOnly: PaymentGateway = {
    provider: "fake-th",
    capabilities: { currencies: ["THB"], countries: ["TH"], methods: ["promptpay"], recurring: false, refunds: false },
    createCheckout: async () => ({ kind: "redirect", url: "https://example.test" }),
    parseWebhook: async () => [],
  };
  registerGateway(thbOnly);
  assert.ok(gatewaysFor("THB", "TH").some((g) => g.provider === "fake-th"));
  assert.ok(!gatewaysFor("USD", "TH").some((g) => g.provider === "fake-th"));
  assert.ok(!gatewaysFor("THB", "US").some((g) => g.provider === "fake-th"));
  assert.ok(gatewaysFor("USD", "US").some((g) => g.provider === "manual"));
});
