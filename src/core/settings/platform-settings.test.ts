import assert from "node:assert/strict";
import { test } from "node:test";
import { validateCaptcha } from "./captcha.ts";
import { DEFAULT_LIMITS, validateLimits } from "./limits.ts";
import { EMPTY_GENERAL, SettingsError, validateGeneral, validateLegal } from "./platform-settings.ts";

const general = (over: Partial<typeof EMPTY_GENERAL>) => validateGeneral({ ...EMPTY_GENERAL, ...over });

test("general: capitals for country and currency, blanks allowed, bad values explained", () => {
  assert.deepEqual(general({}), EMPTY_GENERAL);
  const g = general({ country: "th", currency: "thb", timezone: "Asia/Bangkok", language: "th-TH", taxMode: "inclusive", invoicePrefix: "WLW-", contactEmail: " a@b.test " });
  assert.equal(g.country, "TH");
  assert.equal(g.currency, "THB");
  assert.equal(g.contactEmail, "a@b.test");
  assert.throws(() => general({ country: "THA" }), SettingsError);
  assert.throws(() => general({ currency: "US" }), /three-letter/);
  assert.throws(() => general({ timezone: "Mars/Base" }), /Time zone/);
  assert.throws(() => general({ language: "english!" }), /Language/);
  assert.throws(() => general({ contactEmail: "nope" }), /contact email/);
  assert.throws(() => general({ invoicePrefix: "bad prefix" }), /invoice prefix/);
  assert.throws(() => general({ taxMode: "maybe" as never }), /include tax/);
  assert.throws(() => general({ businessName: "x".repeat(192) }), /191/);
});

test("legal: wording required, addresses are https:// or a path on this site", () => {
  assert.deepEqual(validateLegal({ consentText: " Send me news ", privacyUrl: "https://a.test/p", termsUrl: "/terms" }), { consentText: "Send me news", privacyUrl: "https://a.test/p", termsUrl: "/terms" });
  assert.throws(() => validateLegal({ consentText: "  ", privacyUrl: "", termsUrl: "" }), /cannot be empty/);
  assert.throws(() => validateLegal({ consentText: "x", privacyUrl: "http://a.test", termsUrl: "" }), /privacy/);
  assert.throws(() => validateLegal({ consentText: "x", privacyUrl: "", termsUrl: "//evil.test" }), /terms/);
  assert.throws(() => validateLegal({ consentText: "x".repeat(301), privacyUrl: "", termsUrl: "" }), /300/);
});

test("limits: whole numbers from 1 to 1000, the defaults are what the platform used before", () => {
  assert.deepEqual(DEFAULT_LIMITS, { signupPerEmailPerHour: 5, signupPerIpPerHour: 30, scanPerIpPerMinute: 10, scanPerUserPerMinute: 10 });
  const ok = { signupPerEmailPerHour: "3", signupPerIpPerHour: "50", scanPerIpPerMinute: "20", scanPerUserPerMinute: "1000" };
  assert.equal(validateLimits(ok).scanPerUserPerMinute, 1000);
  for (const bad of ["0", "1001", "1.5", "-2", "abc", ""]) assert.throws(() => validateLimits({ ...ok, signupPerEmailPerHour: bad }), SettingsError, `rejects ${JSON.stringify(bad)}`);
});

test("captcha: none clears the keys; a provider needs both keys; a blank secret keeps the saved one", () => {
  assert.deepEqual(validateCaptcha({ provider: "none", siteKey: "x", secretKey: "y" }, null), { provider: "none", siteKey: "", secretKey: "" });
  assert.throws(() => validateCaptcha({ provider: "turnstile", siteKey: "", secretKey: "s" }, null), /site key/);
  assert.throws(() => validateCaptcha({ provider: "turnstile", siteKey: "k", secretKey: "" }, null), /secret key/);
  const saved = { provider: "turnstile" as const, siteKey: "old", secretKey: "keepme" };
  assert.equal(validateCaptcha({ provider: "turnstile", siteKey: "new", secretKey: "" }, saved).secretKey, "keepme");
  assert.throws(() => validateCaptcha({ provider: "hcaptcha", siteKey: "k", secretKey: "" }, saved), /secret key/, "a secret saved for another provider is not reused");
  assert.throws(() => validateCaptcha({ provider: "bogus", siteKey: "k", secretKey: "s" }, null), /providers/);
});
