import assert from "node:assert/strict";
import { test } from "node:test";
import { available, expiryDate, splitSpend, unspentExpired } from "./credit-pools.ts";

const now = new Date("2026-12-17T00:00:00Z");
const past = new Date("2026-12-01T00:00:00Z");
const future = new Date("2027-01-01T00:00:00Z");

test("nothing lapses while the grants are still valid or never expire", () => {
  assert.equal(unspentExpired([{ delta: 10, expiresAt: future }, { delta: 5, expiresAt: null }], now), 0);
});

test("an expired grant lapses in full when nothing was spent", () => {
  assert.equal(unspentExpired([{ delta: 10, expiresAt: past }], now), 10);
  assert.equal(available([{ delta: 10, expiresAt: past }], now), 0);
});

test("spending uses the grant that expires first, so the newer grant stays whole", () => {
  const rows = [{ delta: 10, expiresAt: past }, { delta: 10, expiresAt: future }, { delta: -5, expiresAt: null }];
  assert.equal(unspentExpired(rows, now), 5);
  assert.equal(available(rows, now), 10);
  assert.equal(available([...rows.slice(0, 2), { delta: -15, expiresAt: null }], now), 5);
});

test("bought credits in the shared pool never lapse", () => {
  const rows = [{ delta: 20, expiresAt: null }, { delta: -7, expiresAt: null }];
  assert.equal(unspentExpired(rows, now), 0);
  assert.equal(available(rows, now), 13);
});

test("splitSpend takes the module's plan credits first, then the shared pool", () => {
  assert.deepEqual(splitSpend(5, 3, 10), { fromModule: 3, fromShared: 2 });
  assert.deepEqual(splitSpend(2, 3, 10), { fromModule: 2, fromShared: 0 });
  assert.deepEqual(splitSpend(4, 0, 4), { fromModule: 0, fromShared: 4 });
  assert.equal(splitSpend(5, 1, 3), null);
  assert.equal(splitSpend(0, 1, 3), null);
});

test("expiryDate is empty when the plan sets no days", () => {
  assert.equal(expiryDate(now, 0), null);
  assert.equal(expiryDate(now, undefined), null);
  assert.equal(expiryDate(now, 30)?.toISOString(), "2027-01-16T00:00:00.000Z");
});
