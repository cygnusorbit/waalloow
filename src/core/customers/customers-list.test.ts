import assert from "node:assert/strict";
import { test } from "node:test";
import { customersToCsv } from "./csv.ts";
import { currentPlans, freePlanOf } from "./customer-plans.ts";
import type { CustomerRow } from "./people.ts";
import { customersHref, parseCustomerQuery } from "./query.ts";

const plans = [
  { id: "p-free", key: "free", name: "Free", priceAmount: 0, billingInterval: "month" },
  { id: "p-pro", key: "pro", name: "Pro", priceAmount: 2900, billingInterval: "year" },
];
const sub = (userId: string, planId: string, over: Partial<{ status: string; currentPeriodEnd: Date | null; createdAt: Date }> = {}) => ({ userId, planId, status: "active", graceUntil: null, currentPeriodEnd: null, createdAt: new Date("2026-01-01"), ...over });

test("the address is read safely and rebuilt without defaults", () => {
  const q = parseCustomerQuery(new URLSearchParams("q=%20ann%20&role=owner&plan=pro&status=suspended&per=25&page=3&id=a&id=b"));
  assert.deepEqual(q, { q: "ann", role: "owner", plan: "pro", status: "suspended", per: 25, page: 3, ids: ["a", "b"] });
  const bad = parseCustomerQuery(new URLSearchParams("role=god&plan=DROP%20TABLE&status=x&per=7&page=-4"));
  assert.deepEqual([bad.role, bad.plan, bad.status, bad.per, bad.page], [undefined, undefined, undefined, 10, 1]);
  assert.equal(customersHref(q, 2), "/admin/customers?q=ann&role=owner&plan=pro&status=suspended&per=25&page=2");
  assert.equal(customersHref(bad), "/admin/customers");
});

test("each customer's live plan: paid ones get a billing word, ended ones fall back", () => {
  const now = new Date("2026-06-01");
  const map = currentPlans([sub("u1", "p-pro"), sub("u2", "p-pro", { currentPeriodEnd: new Date("2026-05-01") }), sub("u3", "p-free"), sub("u4", "p-pro", { status: "canceled" })].filter((s) => s.status !== "canceled"), plans, now);
  assert.deepEqual(map.get("u1"), { key: "pro", name: "Pro", billing: "Yearly", paid: true });
  assert.equal(map.has("u2"), false, "a plan past its end is not live");
  assert.deepEqual(map.get("u3"), { key: "free", name: "Free", billing: null, paid: false });
  assert.equal(freePlanOf([]).name, "Free");
});

test("the newest live plan wins", () => {
  const map = currentPlans([sub("u1", "p-free", { createdAt: new Date("2026-02-01") }), sub("u1", "p-pro", { createdAt: new Date("2026-03-01") })], plans, new Date("2026-06-01"));
  assert.equal(map.get("u1")?.key, "pro");
});

test("the CSV keeps spreadsheets from running a name that looks like a formula", () => {
  const row: CustomerRow = { id: "1", email: "a@b.co", name: "=HYPERLINK(1)", role: "member", banned: false, createdAt: new Date("2026-01-02T00:00:00Z"), credits: 5, backdrops: 2, plan: { key: "free", name: "Free", billing: null, paid: false } };
  const csv = customersToCsv([row]).split("\r\n");
  assert.equal(csv[0], "name,email,role,plan,billing,status,credits,backdrops,joined");
  assert.equal(csv[1], `"'=HYPERLINK(1)","a@b.co","member","Free","","active","5","2","2026-01-02T00:00:00.000Z"`);
});
