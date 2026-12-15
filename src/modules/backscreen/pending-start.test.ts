import assert from "node:assert/strict";
import { test } from "node:test";
import { emailKey } from "./pending-start.ts";

test("the saved key ignores capital letters and spaces, and hides the address", () => {
  assert.equal(emailKey("  Person@Example.TEST "), emailKey("person@example.test"));
  assert.notEqual(emailKey("a@example.test"), emailKey("b@example.test"));
  assert.match(emailKey("a@example.test"), /^[0-9a-f]{64}$/);
  assert.ok(!emailKey("a@example.test").includes("example"));
});
