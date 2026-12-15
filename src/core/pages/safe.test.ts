import assert from "node:assert/strict";
import { test } from "node:test";
import { safeHref, validateSlug } from "./safe.ts";

test("links: web and same-site allowed, script-like refused", () => {
  assert.equal(safeHref("/signup"), "/signup");
  assert.equal(safeHref("https://example.com/a"), "https://example.com/a");
  assert.equal(safeHref("mailto:a@b.co"), "mailto:a@b.co");
  for (const bad of ["javascript:alert(1)", " JaVaScRiPt:alert(1)", "data:text/html,x", "//evil.com", "vbscript:x", 5, undefined]) assert.equal(safeHref(bad), "#");
});

test("slugs", () => {
  assert.equal(validateSlug(" Pricing "), "pricing");
  for (const bad of ["", "a b", "a--b", "-a", "../x", "admin", "A_b"]) assert.throws(() => validateSlug(bad));
});
