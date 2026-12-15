import assert from "node:assert/strict";
import { test } from "node:test";
import { getTheme, readableOn, themeVars, THEMES } from "./themes.ts";

test("every theme gives readable text on its accent colour", () => {
  for (const t of THEMES) assert.match(themeVars({ key: t.key })["--accent-fg"] ?? "", /^#(ffffff|171717)$/);
  assert.equal(readableOn("#ffffff"), "#171717");
  assert.equal(readableOn("#000000"), "#ffffff");
  assert.equal(readableOn("#facc15"), "#171717", "light yellow gets dark text");
});

test("custom accent is validated and unknown keys fall back", () => {
  assert.equal(themeVars({ key: "ocean", accent: "#112233" })["--accent"], "#112233");
  assert.equal(themeVars({ key: "ocean", accent: "red;}body{display:none" })["--accent"], getTheme("ocean").accent, "bad colour is ignored");
  assert.equal(getTheme("nope").key, "classic");
  for (const v of Object.values(themeVars({ key: "violet", accent: "#abcdef" }))) assert.match(v, /^(#[0-9a-f]{6}|\d+px)$/);
});
