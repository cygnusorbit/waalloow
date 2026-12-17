import assert from "node:assert/strict";
import { test } from "node:test";
import { checkPlanOrder } from "./service.ts";

test("a new plan order lists plans that exist, each once (one tab may list only some)", () => {
  assert.doesNotThrow(() => checkPlanOrder(["a", "b", "c"], ["c", "a", "b"]));
  assert.doesNotThrow(() => checkPlanOrder(["a", "b", "c"], ["b", "a"]));
  assert.throws(() => checkPlanOrder(["a", "b", "c"], []), /Reload/);
  assert.throws(() => checkPlanOrder(["a", "b", "c"], ["a", "a", "b"]), /Reload/);
  assert.throws(() => checkPlanOrder(["a", "b"], ["a", "x"]), /Reload/);
});
