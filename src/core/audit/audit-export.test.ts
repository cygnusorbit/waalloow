import assert from "node:assert/strict";
import { test } from "node:test";
import { auditToCsv, parseExportDay } from "./audit-export.ts";

test("header, quoting and formula protection", () => {
  const csv = auditToCsv([{ createdAt: new Date("2026-12-17T10:00:00Z"), actorId: "u1", impersonatorId: null, action: "plan.save", target: "=cmd", detail: { a: 'x"y' } }]);
  const [head, row] = csv.split("\r\n");
  assert.equal(head, "when,actor,acting_as_by,action,target,detail");
  assert.equal(row, `"2026-12-17T10:00:00.000Z","u1","","plan.save","'=cmd","{""a"":""x\\""y""}"`);
});
test("days: empty is open, a good day is a bound, anything else is refused", () => {
  assert.equal(parseExportDay(null), null);
  assert.equal(parseExportDay("2026-12-01")?.toString(), new Date("2026-12-01T00:00:00Z").toString());
  assert.equal((parseExportDay("2026-12-01", true) as Date).toISOString(), "2026-12-01T23:59:59.999Z");
  assert.equal(parseExportDay("12/01/2026"), "bad");
  assert.equal(parseExportDay("2026-13-45"), "bad");
});
