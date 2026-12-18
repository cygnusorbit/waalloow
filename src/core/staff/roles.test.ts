import assert from "node:assert/strict";
import { test } from "node:test";
import { roleCanOpen, staffMustSetUpTwoFactor } from "./roles.ts";

test("staff are held at Security only while two-factor is required and not yet set up; the Master never is", () => {
  assert.equal(staffMustSetUpTwoFactor({ master: false, required: true, twoFactorEnabled: false }), true);
  assert.equal(staffMustSetUpTwoFactor({ master: false, required: true, twoFactorEnabled: true }), false);
  assert.equal(staffMustSetUpTwoFactor({ master: false, required: false, twoFactorEnabled: false }), false);
  assert.equal(staffMustSetUpTwoFactor({ master: true, required: true, twoFactorEnabled: false }), false);
});
test("every staff role can open Security, and nothing else extra is opened to staff", () => {
  for (const r of ["editor", "support", "finance"] as const) assert.equal(roleCanOpen(r, "admin.security"), true);
  assert.equal(roleCanOpen("editor", "admin.plans"), false);
});
