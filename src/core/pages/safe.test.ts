import assert from "node:assert/strict";
import { test } from "node:test";
import { autoSlug, isPageAddress, safeHref, validateSlug } from "./safe.ts";

test("links: web and same-site allowed, script-like refused", () => {
  assert.equal(safeHref("/signup"), "/signup");
  assert.equal(safeHref("https://example.com/a"), "https://example.com/a");
  assert.equal(safeHref("mailto:a@b.co"), "mailto:a@b.co");
  for (const bad of ["javascript:alert(1)", " JaVaScRiPt:alert(1)", "data:text/html,x", "//evil.com", "vbscript:x", 5, undefined]) assert.equal(safeHref(bad), "#");
});

test("address made from a title is never empty or reserved", () => {
  assert.equal(autoSlug("Landing Test!"), "landing-test");
  assert.equal(autoSlug("???"), "page");
  assert.equal(autoSlug("Admin"), "admin-page");
  assert.equal(validateSlug(autoSlug("Café Menü 2026")), "cafe-menu-2026");
});

test("addresses that belong to the app are never page addresses", () => {
  for (const own of ["admin", "app", "pricing", "start", "privacy", "invite", "free-backgrounds", "p"]) {
    assert.equal(isPageAddress(own), false, own);
    assert.throws(() => validateSlug(own), /reserved/, own);
  }
  for (const ok of ["landing-test", "about", "home"]) assert.equal(isPageAddress(ok), true, ok);
  for (const bad of ["", "robots.txt", "A", "a/b", "_next", "a".repeat(101)]) assert.equal(isPageAddress(bad), false, bad);
});

test("slugs", () => {
  assert.equal(validateSlug(" Offers "), "offers");
  for (const bad of ["", "a b", "a--b", "-a", "../x", "admin", "A_b"]) assert.throws(() => validateSlug(bad));
});
