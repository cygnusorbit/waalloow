import assert from "node:assert/strict";
import { test } from "node:test";
import { AiSettingsError, minorToInput, monthBounds, parseMoneyInput, validateAiSettings } from "./usage.ts";

const raw = (o: Partial<Parameters<typeof validateAiSettings>[0]> = {}) => ({ provider: "", image: "", loop: "", assistant: "", monthlyBudget: "", ...o });

test("money typed as 0.05 is stored as 5 minor units; yen has no decimals", () => {
  assert.equal(parseMoneyInput("0.05", 2, "x"), 5);
  assert.equal(parseMoneyInput("12", 2, "x"), 1200);
  assert.equal(parseMoneyInput("", 2, "x"), 0);
  assert.equal(parseMoneyInput("120", 0, "x"), 120);
  for (const bad of ["-1", "abc", "1.234", "1,5"]) assert.throws(() => parseMoneyInput(bad, 2, "Cost"), AiSettingsError, bad);
});

test("AI settings: provider must be registered, costs and budget parse, empty means none", () => {
  const s = validateAiSettings(raw({ provider: "mock", image: "0.04", loop: "0.5", assistant: "0.01", monthlyBudget: "25" }), "USD", ["mcp", "mock"]);
  assert.deepEqual(s, { provider: "mock", costs: { image: 4, loop: 50, assistant: 1 }, monthlyBudget: 2500 });
  assert.equal(validateAiSettings(raw(), "USD", ["mock"]).provider, "");
  assert.throws(() => validateAiSettings(raw({ provider: "nope" }), "USD", ["mock"]), AiSettingsError);
  assert.equal(minorToInput(4, "USD"), "0.04");
  assert.equal(minorToInput(0, "USD"), "");
});

test("the budget month is the UTC calendar month", () => {
  const { start, end } = monthBounds(new Date("2026-12-16T10:00:00Z"));
  assert.equal(start.toISOString(), "2026-12-01T00:00:00.000Z");
  assert.equal(end.toISOString(), "2027-01-01T00:00:00.000Z");
});
