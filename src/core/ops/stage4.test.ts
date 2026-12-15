import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { test } from "node:test";
import { hashKey } from "../apikeys/apikeys.ts";
import { sign, validateWebhookUrl, WebhookError, RETRY_MINUTES } from "../webhooks/webhooks.ts";
import { CREATABLE_TYPES, TenantError, validateTenant, type CreateTenantInput } from "../tenants/tenants.ts";
import { DEFAULT_FREE_TRIES, OpsError, validateOperations } from "./ops.ts";

test("webhook URL: https only, nothing private or local, no login in the address", () => {
  assert.equal(validateWebhookUrl("https://example.com/hook"), "https://example.com/hook");
  for (const bad of ["http://example.com/x", "ftp://example.com", "not a url", "https://localhost/x", "https://app.localhost/x", "https://127.0.0.1/x", "https://10.0.0.5/x", "https://192.168.1.1/x", "https://172.16.0.1/x", "https://169.254.169.254/x", "https://[::1]/x", "https://printer.local/x", "https://db.internal/x", "https://user:pw@example.com/x"]) {
    assert.throws(() => validateWebhookUrl(bad), WebhookError, bad);
  }
  assert.equal(validateWebhookUrl("https://8.8.8.8/x"), "https://8.8.8.8/x");
});

test("webhook signature: t=time,v1=HMAC-SHA256 of time.body", () => {
  const sig = sign("whsec_abc", 1700000000, '{"a":1}');
  assert.equal(sig, `t=1700000000,v1=${createHmac("sha256", "whsec_abc").update('1700000000.{"a":1}').digest("hex")}`);
  assert.notEqual(sig, sign("whsec_other", 1700000000, '{"a":1}'));
  assert.deepEqual(RETRY_MINUTES, [1, 5, 30, 120]);
});

test("API key hash is a stable 64-character SHA-256", () => {
  assert.equal(hashKey("wlw_x").length, 64);
  assert.equal(hashKey("wlw_x"), hashKey("wlw_x"));
  assert.notEqual(hashKey("wlw_x"), hashKey("wlw_y"));
});

test("operations settings: whole numbers in range with plain messages", () => {
  assert.deepEqual(validateOperations({ retentionDays: "30", freeTries: "3" }), { retentionDays: 30, freeTries: 3 });
  assert.deepEqual(validateOperations({ retentionDays: "", freeTries: "" }), { retentionDays: 0, freeTries: DEFAULT_FREE_TRIES });
  for (const bad of [{ retentionDays: "-1", freeTries: "5" }, { retentionDays: "1.5", freeTries: "5" }, { retentionDays: "5", freeTries: "0" }, { retentionDays: "abc", freeTries: "5" }, { retentionDays: "99999", freeTries: "5" }]) {
    assert.throws(() => validateOperations(bad), OpsError);
  }
});

const base: CreateTenantInput = { name: "Acme Studio", type: "white_label", contactEmail: "Ops@Acme.test", country: "th", currency: "usd", timezone: "Asia/Bangkok", language: "en", domain: "Shop.Acme.test", startsAt: "2026-12-31", termMonths: "12", notes: "", firstAdminEmail: "boss@acme.test" };

test("create tenant: validates, normalises, works out the renewal date", () => {
  const v = validateTenant(base);
  assert.deepEqual([v.name, v.type, v.contactEmail, v.country, v.currency, v.domain], ["Acme Studio", "white_label", "ops@acme.test", "TH", "USD", "shop.acme.test"]);
  assert.equal(v.renewsAt?.toISOString().slice(0, 10), "2027-12-31");
  assert.deepEqual(Object.keys(CREATABLE_TYPES), ["white_label", "enterprise"]);
  for (const patch of [{ name: "A" }, { type: "platform" }, { contactEmail: "nope" }, { country: "THA" }, { currency: "US" }, { domain: "not a domain" }, { startsAt: "31/12/2026" }, { termMonths: "0" }, { termMonths: "12", startsAt: "" }, { firstAdminEmail: "x" }, { notes: "x".repeat(2001) }]) {
    assert.throws(() => validateTenant({ ...base, ...patch }), TenantError, JSON.stringify(patch));
  }
  assert.equal(validateTenant({ ...base, startsAt: "", termMonths: "", domain: "", firstAdminEmail: "", contactEmail: "" }).renewsAt, null);
});
