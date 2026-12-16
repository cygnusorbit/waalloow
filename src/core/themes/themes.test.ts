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
  for (const v of Object.values(themeVars({ key: "violet", accent: "#abcdef" }))) assert.match(v, /^(#[0-9a-f]{6}([0-9a-f]{2})?|\d+px)$/);
});

test("Semi-dark is a built-in theme with a dark side menu; the others keep a light one", () => {
  assert.equal(getTheme("semidark").name, "Semi-dark");
  const dark = themeVars({ key: "semidark" });
  assert.equal(dark["--sidebar-bg"], "#2f3349");
  assert.equal(dark["--sidebar-strong"], "#ffffff");
  assert.equal(dark["--sidebar-active"], "#7367f0");
  const light = themeVars({ key: "classic" });
  assert.equal(light["--sidebar-bg"], "#ffffff");
  assert.equal(light["--sidebar-strong"], "#2f2b3d");
  for (const t of THEMES) assert.match(themeVars({ key: t.key })["--sidebar-bg"] ?? "", /^#[0-9a-f]{6}$/);
});

test("the side menu highlight follows a custom accent and stays readable", () => {
  const v = themeVars({ key: "semidark", accent: "#facc15" });
  assert.equal(v["--sidebar-active"], "#facc15");
  assert.equal(v["--sidebar-active-fg"], "#171717", "light yellow gets dark text");
  assert.equal(themeVars({ key: "semidark", accent: "red;}body{display:none" })["--sidebar-active"], "#7367f0", "bad colour is ignored");
});
