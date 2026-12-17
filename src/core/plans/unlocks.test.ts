import assert from "node:assert/strict";
import { test } from "node:test";
import { parseUnlocks } from "./service.ts";

const mods = ["backscreen", "creativestudio"];
const json = (rows: object[]) => JSON.stringify(rows);

test("rows become entitlements with a limit and a duration", () => {
  const rows = parseUnlocks(json([{ key: "backscreen", limit: "", days: "30" }, { key: "bs.samples_per_day", limit: "20", days: "" }, { key: "", limit: "", days: "" }]), mods);
  assert.deepEqual(rows, [
    { key: "backscreen", limitValue: null, durationDays: 30 },
    { key: "bs.samples_per_day", limitValue: 20, durationDays: null },
  ]);
});

test("a module that does not exist is refused", () => {
  assert.throws(() => parseUnlocks(json([{ key: "nope", limit: "", days: "" }]), mods), /Unknown item: nope/);
});

test("the same item twice is refused", () => {
  assert.throws(() => parseUnlocks(json([{ key: "backscreen", limit: "", days: "" }, { key: "backscreen", limit: "", days: "" }]), mods), /listed twice/);
});

test("limit and duration must be whole numbers, duration at least 1", () => {
  assert.throws(() => parseUnlocks(json([{ key: "backscreen", limit: "x", days: "" }]), mods), /Limit must be a whole number/);
  assert.throws(() => parseUnlocks(json([{ key: "backscreen", limit: "", days: "0" }]), mods), /Duration must be 1 or more days/);
  assert.throws(() => parseUnlocks(json([{ key: "backscreen", limit: "", days: "1.5" }]), mods), /Duration must be 1 or more days/);
});

test("text that is not a list is refused", () => {
  assert.throws(() => parseUnlocks("{", mods), /Reload/);
  assert.throws(() => parseUnlocks("{}", mods), /Reload/);
});
