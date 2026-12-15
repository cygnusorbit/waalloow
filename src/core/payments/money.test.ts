import assert from "node:assert/strict";
import { test } from "node:test";
import { computeTotals } from "./money.ts";

test("exclusive tax is added on top", () => {
  assert.deepEqual(computeTotals(10000, 700, "exclusive"), { subtotal: 10000, tax: 700, total: 10700 });
});

test("inclusive tax is carved out of the price", () => {
  assert.deepEqual(computeTotals(10700, 700, "inclusive"), { subtotal: 10000, tax: 700, total: 10700 });
});

test("rounds half up and always adds up", () => {
  for (const amount of [1, 99, 100, 333, 1999, 123457]) {
    for (const rate of [0, 500, 700, 1900, 2000]) {
      for (const mode of ["inclusive", "exclusive"] as const) {
        const r = computeTotals(amount, rate, mode);
        assert.equal(r.subtotal + r.tax, r.total, `${amount} ${rate} ${mode}`);
        assert.ok(r.tax >= 0);
      }
    }
  }
  assert.equal(computeTotals(1, 5000, "exclusive").tax, 1);
});

test("zero rate means no tax; bad input is rejected", () => {
  assert.deepEqual(computeTotals(500, 0, "inclusive"), { subtotal: 500, tax: 0, total: 500 });
  assert.throws(() => computeTotals(-1, 700, "exclusive"));
  assert.throws(() => computeTotals(1.5, 700, "exclusive"));
  assert.throws(() => computeTotals(100, -1, "exclusive"));
});
