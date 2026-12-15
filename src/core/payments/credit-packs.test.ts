import assert from "node:assert/strict";
import { test } from "node:test";
import { bundlesToText, CreditPackError, parseBundles } from "./credit-packs.ts";

test("parseBundles reads one pack per line and converts prices to minor units", () => {
  const b = parseBundles("Starter, 10, 4.99\nBig pack, 100, 34.99", "USD");
  assert.deepEqual(b, [
    { id: "starter", name: "Starter", credits: 10, amount: 499 },
    { id: "big-pack", name: "Big pack", credits: 100, amount: 3499 },
  ]);
  assert.equal(parseBundles("A, 5, 500", "JPY")[0]?.amount, 500, "zero-decimal currencies");
  assert.equal(bundlesToText(b, "USD"), "Starter, 10, 4.99\nBig pack, 100, 34.99");
});

test("parseBundles refuses bad input with a clear message", () => {
  for (const bad of ["", "Starter, 10", "Starter, ten, 4.99", "Starter, 0, 4.99", "Starter, 10, free", "Starter, 10, 0", "Starter, 10, 4.999", ", 10, 4.99"]) {
    assert.throws(() => parseBundles(bad, "USD"), CreditPackError, bad);
  }
  assert.throws(() => parseBundles(Array.from({ length: 9 }, (_, i) => `P${i}, 1, 1`).join("\n"), "USD"), /At most 8/);
});

test("duplicate names get distinct ids", () => {
  const b = parseBundles("Pack, 1, 1\nPack, 2, 2", "USD");
  assert.notEqual(b[0]?.id, b[1]?.id);
});
