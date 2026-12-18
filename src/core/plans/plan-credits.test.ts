import assert from "node:assert/strict";
import { test } from "node:test";
import { creditsLine, periodsElapsed, readPlanCredits } from "./plan-credits.ts";

const d = (s: string) => new Date(`${s}T00:00:00Z`);

test("weeks, months and years are counted from the day the plan started", () => {
  assert.equal(periodsElapsed(d("2026-01-15"), d("2026-01-15"), "week"), 0);
  assert.equal(periodsElapsed(d("2026-01-15"), d("2026-01-21"), "week"), 0);
  assert.equal(periodsElapsed(d("2026-01-15"), d("2026-01-22"), "week"), 1);
  assert.equal(periodsElapsed(d("2026-01-15"), d("2026-02-14"), "month"), 0);
  assert.equal(periodsElapsed(d("2026-01-15"), d("2026-02-15"), "month"), 1);
  assert.equal(periodsElapsed(d("2026-01-15"), d("2026-12-31"), "month"), 11);
  assert.equal(periodsElapsed(d("2026-01-15"), d("2027-01-14"), "year"), 0);
  assert.equal(periodsElapsed(d("2026-01-15"), d("2027-01-15"), "year"), 1);
  assert.equal(periodsElapsed(d("2026-03-01"), d("2026-02-01"), "month"), 0, "a date before the start is period 0");
});

test("the credits of a plan read as words", () => {
  assert.equal(creditsLine([]), "0 credits");
  assert.equal(creditsLine([{ key: "backscreen", limitValue: null }]), "0 credits");
  assert.equal(creditsLine([{ key: "credits.monthly", limitValue: 10 }]), "10 credits every month");
  assert.equal(creditsLine([{ key: "credits.yearly", limitValue: 120 }]), "120 credits every year");
  assert.equal(creditsLine([{ key: "credits.weekly", limitValue: 1 }]), "1 credit every week");
  assert.equal(creditsLine([{ key: "credits.once", limitValue: 25 }]), "25 credits once");
});

test("a plan's total and refill are read back for the form", () => {
  assert.deepEqual(readPlanCredits([]), { total: "", refill: "never" });
  assert.deepEqual(readPlanCredits([{ key: "credits.monthly", limitValue: 40 }]), { total: "40", refill: "month" });
  assert.deepEqual(readPlanCredits([{ key: "credits.once", limitValue: 5 }]), { total: "5", refill: "never" });
  assert.equal(periodsElapsed(d("2026-01-15"), d("2030-01-15"), "once"), 0, "once is always the first period");
});

test("credits of one module are read from their own keys, with the expiry days", async () => {
  const { readScopeCredits } = await import("./plan-credits.ts");
  const ents = [
    { key: "credits.monthly", limitValue: 10 },
    { key: "credits.monthly@backscreen", limitValue: 40 },
    { key: "credits.expire_days@backscreen", limitValue: 30 },
  ];
  assert.deepEqual(readScopeCredits(ents, ""), { total: "10", refill: "month", expireDays: "" });
  assert.deepEqual(readScopeCredits(ents, "backscreen"), { total: "40", refill: "month", expireDays: "30" });
  assert.deepEqual(readScopeCredits(ents, "creativestudio"), { total: "", refill: "never", expireDays: "" });
});
