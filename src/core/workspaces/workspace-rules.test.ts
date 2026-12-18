import assert from "node:assert/strict";
import { test } from "node:test";
import { canCreateWorkspace, canDeleteWorkspace, canRenameWorkspace, canTransferWorkspace, cleanWorkspaceName } from "./workspace-rules.ts";

test("creating depends on the plan's number of extra workspaces", () => {
  assert.equal(canCreateWorkspace(undefined, 0), false);
  assert.equal(canCreateWorkspace(null, 99), true);
  assert.equal(canCreateWorkspace(2, 1), true);
  assert.equal(canCreateWorkspace(2, 2), false);
});
test("rename is for owner and admin; transfer is for the owner of a created workspace", () => {
  assert.deepEqual((["owner", "admin", "member", "viewer"] as const).map(canRenameWorkspace), [true, true, false, false]);
  assert.equal(canTransferWorkspace("owner", false), true);
  assert.equal(canTransferWorkspace("owner", true), false);
  assert.equal(canTransferWorkspace("admin", false), false);
});
test("names are trimmed, collapsed and limited", () => {
  assert.equal(cleanWorkspaceName("  Brand   team "), "Brand team");
  assert.throws(() => cleanWorkspaceName("   "), /name/);
  assert.throws(() => cleanWorkspaceName("x".repeat(81)), /80/);
});
test("only the owner deletes a workspace they created, never the personal one", () => {
  assert.deepEqual((["owner", "admin", "member", "viewer"] as const).map((r) => canDeleteWorkspace(r, false)), [true, false, false, false]);
  assert.equal(canDeleteWorkspace("owner", true), false);
});
