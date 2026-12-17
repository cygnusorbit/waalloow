import assert from "node:assert/strict";
import { test } from "node:test";
import { libraryIdOf, libraryStyle } from "./free-style.ts";

test("a library style round-trips and fits the 40-character column", () => {
  const id = "123e4567-e89b-12d3-a456-426614174000";
  assert.equal(libraryStyle(id).length, 40);
  assert.equal(libraryIdOf(libraryStyle(id)), id);
});

test("the four classic styles are not library styles", () => {
  for (const s of ["modern", "office", "lib:", ""]) assert.equal(libraryIdOf(s), null, s);
});
