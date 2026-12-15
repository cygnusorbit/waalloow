import assert from "node:assert/strict";
import { test } from "node:test";
import { applyVendorKeyChanges, maskKey, VendorKeyError } from "./vendor-keys.ts";
import { isSecretNamespace } from "../config/tenant-config.ts";

test("a typed key is saved, a blank box keeps the old one, remove deletes it", () => {
  const a = applyVendorKeyChanges({}, { openai: " sk-abc1234 ", fal: "" });
  assert.deepEqual(a, { openai: "sk-abc1234" });
  assert.deepEqual(applyVendorKeyChanges(a, { openai: "", fal: undefined }), a);
  assert.deepEqual(applyVendorKeyChanges(a, { openai: "remove" }), {});
  assert.deepEqual(applyVendorKeyChanges(a, { openai: "sk-new9999" }), { openai: "sk-new9999" });
});

test("a key with spaces or an absurd length is refused", () => {
  assert.throws(() => applyVendorKeyChanges({}, { fal: "two words" }), VendorKeyError);
  assert.throws(() => applyVendorKeyChanges({}, { fal: "x".repeat(401) }), VendorKeyError);
});

test("a masked key shows only the last four characters", () => {
  assert.equal(maskKey("sk-secret-abcd1234"), "••••1234");
  assert.ok(!maskKey("sk-secret-abcd1234").includes("secret"));
});

test("the key namespace is stored encrypted", () => {
  assert.equal(isSecretNamespace("ai_keys"), true);
});
