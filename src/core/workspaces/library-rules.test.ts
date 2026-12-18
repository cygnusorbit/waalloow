import assert from "node:assert/strict";
import { test } from "node:test";
import { canAddToLibrary, canRemoveFromLibrary } from "./library-rules.ts";

test("viewers can look but not add or remove", () => {
  assert.equal(canAddToLibrary("viewer"), false);
  assert.equal(canRemoveFromLibrary("viewer", "u1", "u1"), false);
});
test("members add, and remove only what they shared", () => {
  assert.equal(canAddToLibrary("member"), true);
  assert.equal(canRemoveFromLibrary("member", "u1", "u1"), true);
  assert.equal(canRemoveFromLibrary("member", "u2", "u1"), false);
});
test("owners and admins remove anything", () => {
  assert.equal(canRemoveFromLibrary("owner", "u2", "u1"), true);
  assert.equal(canRemoveFromLibrary("admin", "u2", "u1"), true);
});
