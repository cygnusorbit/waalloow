import assert from "node:assert/strict";
import { test } from "node:test";
import { CREDIT_ACTIONS, CreditCostError, DEFAULT_LOOP_CREDIT_COST, validateCreditCosts } from "./credit-costs.ts";

test("credit costs: the loop video default is the old fixed 5", () => {
  assert.equal(DEFAULT_LOOP_CREDIT_COST, 5);
  assert.deepEqual(CREDIT_ACTIONS.map((a) => [a.key, a.defaultCost]), [["backscreen.loop", 5], ["creativestudio.remove-background", 2], ["creativestudio.upscale", 3], ["creativestudio.vectorize", 2], ["creativestudio.generate-image", 4], ["creativestudio.edit-photo", 4], ["creativestudio.restyle", 4], ["creativestudio.expand-image", 4], ["creativestudio.enhance", 1], ["creativestudio.design-poster", 5], ["creativestudio.brand-mockup", 1], ["creativestudio.logo-designer", 6], ["creativestudio.headshots", 8]]);
});

const others = { "creativestudio.remove-background": "2", "creativestudio.upscale": "3", "creativestudio.vectorize": "2", "creativestudio.generate-image": "4", "creativestudio.edit-photo": "4", "creativestudio.restyle": "4", "creativestudio.expand-image": "4", "creativestudio.enhance": "1", "creativestudio.design-poster": "5", "creativestudio.brand-mockup": "1", "creativestudio.logo-designer": "6", "creativestudio.headshots": "8" };

test("credit costs: whole numbers from 1 to 10000 only", () => {
  assert.deepEqual(validateCreditCosts({ "backscreen.loop": " 12 ", ...others }), { "backscreen.loop": 12, "creativestudio.remove-background": 2, "creativestudio.upscale": 3, "creativestudio.vectorize": 2, "creativestudio.generate-image": 4, "creativestudio.edit-photo": 4, "creativestudio.restyle": 4, "creativestudio.expand-image": 4, "creativestudio.enhance": 1, "creativestudio.design-poster": 5, "creativestudio.brand-mockup": 1, "creativestudio.logo-designer": 6, "creativestudio.headshots": 8 });
  for (const bad of ["0", "10001", "1.5", "-3", "abc", ""]) assert.throws(() => validateCreditCosts({ "backscreen.loop": bad, ...others }), CreditCostError, `rejects ${JSON.stringify(bad)}`);
  for (const key of Object.keys(others)) assert.throws(() => validateCreditCosts({ "backscreen.loop": "5", ...others, [key]: "0" }), CreditCostError, `${key} must be 1 or more`);
  assert.throws(() => validateCreditCosts({}), CreditCostError, "a missing field is rejected");
});
