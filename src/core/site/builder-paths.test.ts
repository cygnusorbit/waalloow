import assert from "node:assert/strict";
import { test } from "node:test";
import { isPageAddress, validateSlug } from "../pages/safe.ts";
import { BUILDER_PATHS, RESERVED_PATHS } from "./reserved-paths.ts";

test("built-in public pages can be replaced by a builder page; app paths cannot", () => {
  for (const p of BUILDER_PATHS) {
    assert.ok(RESERVED_PATHS.includes(p), `${p} stays a path of the app (no redirect can take it)`);
    assert.equal(validateSlug(p.slice(1)), p.slice(1));
    assert.equal(isPageAddress(p.slice(1)), true);
  }
  for (const own of ["admin", "api", "login", "p"]) assert.equal(isPageAddress(own), false, own);
});
