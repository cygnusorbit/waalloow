import assert from "node:assert/strict";
import { test } from "node:test";
import { pricingFaq } from "./pricing-faq.ts";

const base = { price: "$4.99", freeTries: 5, retentionDays: 0, contactEmail: "" };

test("pricing FAQ: price and free tries come from the settings", () => {
  const text = pricingFaq(base).map((i) => i.answer).join(" ");
  assert.ok(text.includes("$4.99"));
  assert.ok(text.includes("up to 5 watermarked"));
  assert.ok(pricingFaq({ ...base, freeTries: 12 }).some((i) => i.answer.includes("up to 12 watermarked")));
});

test("pricing FAQ: retention question only when a retention is set", () => {
  assert.ok(!pricingFaq(base).some((i) => i.question.includes("kept")));
  assert.ok(pricingFaq({ ...base, retentionDays: 90 }).some((i) => i.question.includes("kept") && i.answer.includes("90 days")));
});

test("pricing FAQ: refund answer names the contact email only when there is one", () => {
  const last = (e: string) => pricingFaq({ ...base, contactEmail: e }).at(-1)?.answer ?? "";
  assert.ok(last("help@example.com").includes("help@example.com"));
  assert.ok(!last("").includes("@"));
});
