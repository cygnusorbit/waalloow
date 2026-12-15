import assert from "node:assert/strict";
import { test } from "node:test";
import { formatPrice, fromMinorUnits, toMinorUnits } from "./price.ts";

test("prices convert to and from minor units per currency", () => {
  assert.equal(toMinorUnits("49", "USD"), 4900);
  assert.equal(toMinorUnits("49.9", "usd"), 4990);
  assert.equal(toMinorUnits("500", "JPY"), 500);
  assert.equal(toMinorUnits("1.234", "KWD"), 1234);
  assert.equal(fromMinorUnits(4990, "USD"), "49.90");
  assert.throws(() => toMinorUnits("49.999", "USD"), /decimal/);
  assert.throws(() => toMinorUnits("-5", "USD"), /number/);
  assert.throws(() => toMinorUnits("1e3", "USD"), /number/);
  assert.match(formatPrice(4900, "USD"), /49\.00/);
});
