import assert from "node:assert/strict";
import { test } from "node:test";
import { pickBackdropPlan } from "./backdrop.ts";
import { intervalName, intervalPer, parseInterval } from "./interval.ts";

test("Single Payment is named, worded and read from forms", () => {
  assert.equal(intervalName("one_time"), "Single Payment");
  assert.equal(intervalName("year"), "Yearly");
  assert.equal(intervalName("month"), "Monthly");
  assert.equal(intervalPer("one_time"), "once");
  assert.equal(intervalPer("month"), "per month");
  assert.equal(parseInterval("one_time"), "one_time");
  assert.equal(parseInterval("weekly"), "month");
  assert.equal(parseInterval(null), "month");
});

test("the backdrop price comes from the first Active Single Payment plan with a price", () => {
  const p = (billingInterval: string, status: string, priceAmount: number, sortOrder: number, id = `${billingInterval}${sortOrder}`) => ({ id, billingInterval, status, priceAmount, sortOrder });
  assert.equal(pickBackdropPlan([p("month", "active", 900, 1), p("one_time", "hidden", 400, 2), p("one_time", "active", 0, 3)]), null);
  assert.equal(pickBackdropPlan([p("one_time", "active", 700, 20, "b"), p("one_time", "active", 500, 10, "a")])?.id, "a");
});
