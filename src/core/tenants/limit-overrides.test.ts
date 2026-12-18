import assert from "node:assert/strict";
import { test } from "node:test";
import { formatLimitOverrides, parseLimitOverrides } from "./limit-overrides.ts";

test("lines become limits and format back the same way", () => {
  const o = parseLimitOverrides("team.seats = 50\n\nbs.samples_per_day = unlimited\n");
  assert.deepEqual(o, { "team.seats": 50, "bs.samples_per_day": null });
  assert.equal(formatLimitOverrides(o), "team.seats = 50\nbs.samples_per_day = unlimited");
});
test("bad lines are refused with the line number", () => {
  assert.throws(() => parseLimitOverrides("team.seats 50"), /line 1/);
  assert.throws(() => parseLimitOverrides("ok.x = 1\nTeam Seats = 5"), /line 2/);
  assert.throws(() => parseLimitOverrides("a.b = -3"), /whole number/);
  assert.throws(() => parseLimitOverrides("a.b = 1\na.b = 2"), /twice/);
});
test("nothing typed means no overrides", () => {
  assert.deepEqual(parseLimitOverrides(""), {});
  assert.equal(formatLimitOverrides(null), "");
});
