import assert from "node:assert/strict";
import { test } from "node:test";
import { checkPlanDeletable, PlanInUseError } from "./service.ts";

const none = { customers: 0, workspaces: 0, prices: 0 };

test("an unused plan can be deleted", () => {
  assert.doesNotThrow(() => checkPlanDeletable({ key: "team" }, none));
});

test("the free plan can never be deleted", () => {
  assert.throws(() => checkPlanDeletable({ key: "free" }, none), /free plan/);
});

test("a plan that is in use says who uses it and points to Retired", () => {
  assert.throws(() => checkPlanDeletable({ key: "pro" }, { customers: 2, workspaces: 1, prices: 1 }), /2 customer plans, 1 workspace plan, 1 price\. Set it to Retired/);
});

test("an unused-by-workspaces plan in use by customers can be forced; the reason is a PlanInUseError", () => {
  assert.throws(() => checkPlanDeletable({ key: "pro" }, { customers: 2, workspaces: 0, prices: 0 }), (e) => e instanceof PlanInUseError);
  assert.doesNotThrow(() => checkPlanDeletable({ key: "pro" }, { customers: 0, workspaces: 0, prices: 0 }));
  assert.throws(() => checkPlanDeletable({ key: "pro" }, { customers: 0, workspaces: 1, prices: 0 }), /workspace plan/);
});
