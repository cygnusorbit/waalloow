import assert from "node:assert/strict";
import { test } from "node:test";
import { normalizeHost } from "./resolve.ts";

test("normalizeHost lower-cases and strips port and trailing dot", () => {
  assert.equal(normalizeHost("App.Example.COM:3000"), "app.example.com");
  assert.equal(normalizeHost("example.com."), "example.com");
  assert.equal(normalizeHost("a.com, b.com"), "a.com");
  assert.equal(normalizeHost(null), "");
  assert.equal(normalizeHost(undefined), "");
});
