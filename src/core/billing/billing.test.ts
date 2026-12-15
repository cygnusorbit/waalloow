import assert from "node:assert/strict";
import { test } from "node:test";
import { composePaymentFailedEmail } from "../subscriptions/dunning.ts";
import { CouponError, discountFor, validateCoupon } from "./coupons.ts";
import { renderInvoiceHtml, type InvoiceView } from "./invoice-html.ts";
import { invoiceNumber } from "./invoices.ts";
import { BillingSettingsError, validateGraceDays } from "./settings.ts";

const form = (o: Partial<Parameters<typeof validateCoupon>[0]> = {}) => ({ code: "spring10", kind: "percent" as const, value: "10", currency: "", maxUses: "", expires: "", ...o });

test("coupon form: codes are capitals, percent 1 to 100, fixed needs a currency, limits are whole numbers", () => {
  const ok = validateCoupon(form());
  assert.deepEqual([ok.code, ok.kind, ok.value, ok.currency, ok.maxUses, ok.expiresAt], ["SPRING10", "percent", 10, null, null, null]);
  assert.equal(validateCoupon(form({ kind: "fixed", value: "5.50", currency: "usd" })).value, 550);
  assert.equal(validateCoupon(form({ kind: "fixed", value: "500", currency: "jpy" })).value, 500);
  for (const bad of [form({ code: "no" }), form({ code: "bad code" }), form({ value: "0" }), form({ value: "101" }), form({ value: "1.5" }), form({ kind: "fixed", currency: "" }), form({ kind: "fixed", value: "0", currency: "USD" }), form({ maxUses: "0" }), form({ maxUses: "x" }), form({ expires: "2001-01-01" })]) {
    assert.throws(() => validateCoupon(bad), CouponError);
  }
  assert.equal(validateCoupon(form({ expires: "2099-01-01" })).expiresAt?.toISOString(), "2099-01-01T23:59:59.000Z");
});

test("coupon maths: percent rounds down, fixed is capped at the price, never negative", () => {
  assert.equal(discountFor({ kind: "percent", value: 10 }, 499), 49);
  assert.equal(discountFor({ kind: "percent", value: 100 }, 499), 499);
  assert.equal(discountFor({ kind: "fixed", value: 1000 }, 499), 499);
  assert.equal(discountFor({ kind: "fixed", value: 100 }, 499), 100);
  assert.equal(discountFor({ kind: "percent", value: 10 }, 0), 0);
});

test("grace period: whole days from 0 to 60", () => {
  assert.equal(validateGraceDays("7"), 7);
  assert.equal(validateGraceDays(" 0 "), 0);
  for (const bad of ["", "-1", "61", "1.5", "abc", "100"]) assert.throws(() => validateGraceDays(bad), BillingSettingsError);
});

test("invoice numbers: prefix and six digits, default prefix when blank", () => {
  assert.equal(invoiceNumber("WLW-", 42), "WLW--000042");
  assert.equal(invoiceNumber("WLW", 42), "WLW-000042");
  assert.equal(invoiceNumber("  ", 1), "INV-000001");
  assert.equal(invoiceNumber("A", 1234567), "A-1234567");
});

const view = (o: Partial<InvoiceView> = {}): InvoiceView => ({
  number: "INV-000001", status: "issued", issuedAt: new Date("2026-12-15T10:00:00Z"),
  seller: { name: "Shop", legalName: "Shop Co <Ltd>", taxId: "TH123", country: "TH", contactEmail: "a@shop.test" },
  buyerEmail: "b@x.test", description: "30 credits", currency: "USD", subtotal: 1000, discount: 0, couponCode: null, tax: 70, total: 1070, taxMode: "exclusive",
  locale: { language: "en", timezone: "Asia/Bangkok" }, ...o,
});

test("invoice page: shows the numbers, escapes everything, marks a refunded one void", () => {
  const html = renderInvoiceHtml(view({ buyerEmail: '"><script>x</script>@e.test', description: "<b>x</b>" }));
  assert.ok(html.includes("Invoice INV-000001") && html.includes("$10.70") && html.includes("$0.70"));
  assert.ok(!html.includes("<script>x") && !html.includes("<b>x</b>") && html.includes("Shop Co &lt;Ltd&gt;"));
  assert.ok(!html.includes("This invoice is void"), "not void when issued");
  assert.ok(renderInvoiceHtml(view({ status: "void" })).includes("This invoice is void"));
});

test("invoice page: the coupon line, and the price before the coupon, for both tax modes", () => {
  const ex = renderInvoiceHtml(view({ discount: 100, couponCode: "SPRING10", subtotal: 900, tax: 63, total: 963 }));
  assert.ok(ex.includes("Coupon SPRING10") && ex.includes("-$1.00") && ex.includes("$10.00"), "item price 9.00 + 1.00 coupon");
  const inc = renderInvoiceHtml(view({ taxMode: "inclusive", discount: 100, couponCode: "C", subtotal: 841, tax: 59, total: 900 }));
  assert.ok(inc.includes("$10.00") && inc.includes("Tax included") && inc.includes("$9.00"), "item 9.00 + 1.00 discount, total 9.00");
});

test("failed-payment email names the plan and the last day, and escapes names", () => {
  const m = composePaymentFailedEmail({ to: "a@b.test", siteName: "Shop", planUrl: "https://x.test/app/payment-method", graceUntil: new Date("2026-12-22T00:00:00Z"), planName: "Pro <1>" });
  assert.ok(m.subject.includes("Shop") && m.text.includes("2026-12-22") && m.text.includes("https://x.test/app/payment-method"));
  assert.ok(m.html.includes("Pro &lt;1&gt;") && !m.html.includes("<1>"));
});
