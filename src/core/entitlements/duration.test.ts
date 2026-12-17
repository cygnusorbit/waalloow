import assert from "node:assert/strict";
import { test } from "node:test";
import { stillRunning } from "./resolve.ts";

const day = 86_400_000;
const start = new Date("2026-01-01T00:00:00Z");
const rows = [{ key: "a", durationDays: 30 }, { key: "b", durationDays: null }, { key: "c" }];

test("a duration ends the access that many days after purchase", () => {
  assert.deepEqual(stillRunning(rows, start, new Date(start.getTime() + 29 * day)).map((r) => r.key), ["a", "b", "c"]);
  assert.deepEqual(stillRunning(rows, start, new Date(start.getTime() + 30 * day)).map((r) => r.key), ["b", "c"]);
});

test("with no purchase date nothing is cut off", () => {
  assert.deepEqual(stillRunning(rows, null, new Date(start.getTime() + 999 * day)).map((r) => r.key), ["a", "b", "c"]);
});
