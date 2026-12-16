import assert from "node:assert/strict";
import { test } from "node:test";
import { analyseMargin, creditValue, DEFAULT_TARGET_MARGIN_PCT, PricingError, validatePricing } from "./pricing.ts";
import { CREDIT_ACTIONS } from "./credit-costs.ts";

const allOn = CREDIT_ACTIONS.map((a) => a.key);

test("pricing: a blank cost means not known yet and a filled one is kept in minor units", () => {
  const p = validatePricing({ vendor: { "creativestudio.upscale": "0.05", "backscreen.loop": "1.5" }, margin: "40", on: allOn }, "USD");
  assert.deepEqual(p, { vendorCosts: { "creativestudio.upscale": 5, "backscreen.loop": 150 }, targetMarginPct: 40, off: [] });
  assert.equal(DEFAULT_TARGET_MARGIN_PCT, 50);
});

test("pricing: bad amounts and margins are refused with a clear message", () => {
  for (const bad of ["abc", "-1", "0.001", "1,5"]) assert.throws(() => validatePricing({ vendor: { "creativestudio.upscale": bad }, margin: "50", on: allOn }, "USD"), PricingError, bad);
  for (const bad of ["", "96", "-1", "12.5", "x"]) assert.throws(() => validatePricing({ vendor: {}, margin: bad, on: allOn }, "USD"), PricingError, `margin ${bad}`);
  assert.equal(validatePricing({ vendor: {}, margin: "0", on: allOn }, "USD").targetMarginPct, 0);
});

test("pricing: a switch left off lists the tool, and loop videos cannot be switched off", () => {
  const p = validatePricing({ vendor: {}, margin: "50", on: allOn.filter((k) => k !== "creativestudio.restyle" && k !== "backscreen.loop") }, "USD");
  assert.deepEqual(p.off, ["creativestudio.restyle"]);
});

test("pricing: the cheapest pack decides what a credit is worth", () => {
  assert.equal(creditValue([]), 0);
  assert.equal(creditValue([{ id: "a", name: "A", credits: 10, amount: 499 }, { id: "b", name: "B", credits: 100, amount: 3499 }]), 34.99);
});

test("pricing: margin, status and the fewest credits that reach the target", () => {
  assert.deepEqual(analyseMargin({ credits: 4, vendorCost: 0, valuePerCredit: 35, targetPct: 50 }), { status: "unknown" });
  assert.deepEqual(analyseMargin({ credits: 4, vendorCost: 10, valuePerCredit: 0, targetPct: 50 }), { status: "unknown" });
  const ok = analyseMargin({ credits: 4, vendorCost: 40, valuePerCredit: 50, targetPct: 50 });
  assert.equal(ok.status === "ok" && ok.marginPct, 80);
  const low = analyseMargin({ credits: 2, vendorCost: 60, valuePerCredit: 50, targetPct: 50 });
  assert.equal(low.status === "low" && low.marginPct, 40);
  assert.equal(low.status === "low" && low.minCredits, 3);
  const loss = analyseMargin({ credits: 1, vendorCost: 80, valuePerCredit: 50, targetPct: 50 });
  assert.equal(loss.status, "loss");
  assert.equal(loss.status === "loss" && loss.minCredits, 4);
  const exact = analyseMargin({ credits: 2, vendorCost: 50, valuePerCredit: 50, targetPct: 50 });
  assert.equal(exact.status === "ok" && exact.minCredits, 2);
});
