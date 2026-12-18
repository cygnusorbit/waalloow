import assert from "node:assert/strict";
import { test } from "node:test";
import { auditWho, impersonatorOf } from "./viewing.ts";

test("impersonatorOf is the Master id in a View as customer session, else null", () => {
  assert.equal(impersonatorOf({ session: { impersonatedBy: "m1" } }), "m1");
  assert.equal(impersonatorOf({ session: { impersonatedBy: null } }), null);
  assert.equal(impersonatorOf({ session: {} }), null);
});

test("auditWho names the customer and adds the Master only when one is acting", () => {
  assert.deepEqual(auditWho({ session: {}, user: { id: "u1" } }), { actorId: "u1" });
  assert.deepEqual(auditWho({ session: { impersonatedBy: "m1" }, user: { id: "u1" } }), { actorId: "u1", impersonatorId: "m1" });
});
