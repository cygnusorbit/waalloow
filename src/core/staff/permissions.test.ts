import assert from "node:assert/strict";
import { test } from "node:test";
import { allows, buildGrid, canOpenItem, defaultLevel, levelFromSwitches, levelOf, PERMISSION_KEYS, rowsForRole } from "./permissions.ts";

test("defaults match today's rights", () => {
  assert.equal(defaultLevel("editor", "admin.pages"), "manage");
  assert.equal(defaultLevel("editor", "admin.orders"), "none");
  assert.equal(defaultLevel("support", "admin.customers"), "view");
  assert.equal(defaultLevel("finance", "admin.refunds"), "manage");
  assert.equal(defaultLevel("finance", "admin.pages"), "none");
});
test("a role with no saved rows follows the defaults; one with rows follows only them", () => {
  const empty = buildGrid([]);
  assert.equal(levelOf(empty, "editor", "admin.themes"), "manage");
  const saved = buildGrid(rowsForRole("editor", { "admin.pages": "view" }));
  assert.equal(levelOf(saved, "editor", "admin.pages"), "view");
  assert.equal(levelOf(saved, "editor", "admin.themes"), "none");
  assert.equal(levelOf(saved, "finance", "admin.refunds"), "manage", "other roles keep their defaults");
});
test("view is enough to open, manage is needed to change, and an area means any of its pages", () => {
  const g = buildGrid(rowsForRole("editor", { "admin.pages": "view", "admin.seo": "manage" }));
  assert.equal(canOpenItem(g, "editor", "admin.pages"), true);
  assert.equal(allows(g, "editor", "admin.pages", "manage"), false);
  assert.equal(allows(g, "editor", "admin.seo", "manage"), true);
  assert.equal(allows(g, "editor", "content", "manage"), true);
  assert.equal(allows(g, "editor", ["support", "finance"], "view"), false);
  assert.equal(allows(g, null, "content", "view"), false);
});
test("Security is open to every staff role and is not in the grid", () => {
  assert.equal(canOpenItem(buildGrid(rowsForRole("support", {})), "support", "admin.security"), true);
  assert.equal(PERMISSION_KEYS.includes("admin.security"), false);
});
test("switches: manage implies view", () => {
  assert.deepEqual([levelFromSwitches(false, false), levelFromSwitches(true, false), levelFromSwitches(false, true), levelFromSwitches(true, true)], ["none", "view", "manage", "manage"]);
});
