import assert from "node:assert/strict";
import { test } from "node:test";
import { renewalsDue } from "./renewals.ts";

const now = new Date("2026-12-17T10:00:00Z");
const d = (s: string) => new Date(`${s}T00:00:00Z`);

test("only active tenants renewing within the window or overdue, soonest first", () => {
  const out = renewalsDue([
    { tenantId: "a", name: "A", renewsAt: d("2027-01-10"), status: "active" },
    { tenantId: "b", name: "B", renewsAt: d("2026-12-01"), status: "active" },
    { tenantId: "c", name: "C", renewsAt: d("2027-06-01"), status: "active" },
    { tenantId: "d", name: "D", renewsAt: d("2026-12-20"), status: "suspended" },
    { tenantId: "e", name: "E", renewsAt: null, status: "active" },
  ], now, 60);
  assert.deepEqual(out.map((r) => [r.tenantId, r.daysLeft]), [["b", -16], ["a", 24]]);
});
test("the last day of the window counts, one day past it does not", () => {
  const rows = [{ tenantId: "x", name: "X", renewsAt: d("2027-02-15"), status: "active" }];
  assert.equal(renewalsDue(rows, now, 60).length, 1);
  assert.equal(renewalsDue(rows, now, 59).length, 0);
});
