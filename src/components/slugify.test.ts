import assert from "node:assert/strict";
import { test } from "node:test";
import { slugify } from "./slugify.ts";

test("a name becomes a short address", () => {
  assert.equal(slugify("Pro Plus"), "pro-plus");
  assert.equal(slugify("  Café  Déjà vu!! "), "cafe-deja-vu");
  assert.equal(slugify("---"), "");
  assert.equal(slugify("A".repeat(80), 10), "aaaaaaaaaa");
  assert.equal(slugify("3 months", 64, true), "months");
  assert.equal(slugify("3 months"), "3-months");
});
