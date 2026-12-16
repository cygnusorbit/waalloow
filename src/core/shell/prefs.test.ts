import assert from "node:assert/strict";
import { test } from "node:test";
import { cookieValue, DEFAULT_PREFS, parsePrefs, prefsFromCookie, PrefsError, resolvePrefs, shellAttrs, validateAppearanceDefaults } from "./prefs.ts";

test("prefs: bad keys and values are dropped, good ones kept", () => {
  assert.deepEqual(parsePrefs({ mode: "dark", skin: "neon", menu: "collapsed", extra: 1, primary: "#ABCDEF", semiDark: true }), { mode: "dark", menu: "collapsed", primary: "#abcdef", semiDark: true });
  assert.deepEqual(parsePrefs({ primary: "red", dir: "up", navbar: 3 }), {});
  assert.deepEqual(parsePrefs(null), {});
  assert.deepEqual(parsePrefs("x"), {});
  assert.deepEqual(parsePrefs([1]), {});
  assert.deepEqual(parsePrefs({ primary: null, semiDark: null }), { primary: null, semiDark: null });
});

test("prefs: the cookie round-trips and a broken cookie is ignored", () => {
  const own = { mode: "dark" as const, dir: "rtl" as const, primary: "#0d9394" };
  assert.deepEqual(prefsFromCookie(cookieValue(own)), own);
  assert.deepEqual(prefsFromCookie(undefined), {});
  assert.deepEqual(prefsFromCookie("%E0%A4%A"), {});
  assert.deepEqual(prefsFromCookie(encodeURIComponent("{not json")), {});
});

test("prefs: own choices beat platform defaults, which beat the built-in ones", () => {
  const r = resolvePrefs({ mode: "dark", menu: "collapsed" }, { mode: "light", content: "wide" });
  assert.equal(r.mode, "light");
  assert.equal(r.menu, "collapsed");
  assert.equal(r.content, "wide");
  assert.equal(r.skin, DEFAULT_PREFS.skin);
  assert.equal(resolvePrefs({ primary: "#7367f0" }, { primary: null }).primary, null);
});

test("prefs: the root carries one attribute per setting, and data-semi only when it is set", () => {
  const a = shellAttrs(DEFAULT_PREFS);
  assert.equal(a.dir, "ltr");
  assert.equal(a["data-mode"], "light");
  assert.equal("data-semi" in a, false);
  assert.equal(shellAttrs({ ...DEFAULT_PREFS, semiDark: true })["data-semi"], "on");
  assert.equal(shellAttrs({ ...DEFAULT_PREFS, semiDark: false })["data-semi"], "off");
});

test("prefs: the Appearance defaults form is checked", () => {
  const ok = { mode: "system", skin: "bordered", semiDark: "on", menu: "collapsed", navbar: "static", content: "wide", dir: "rtl", primary: " #7367F0 " };
  assert.deepEqual(validateAppearanceDefaults(ok), { mode: "system", skin: "bordered", semiDark: true, menu: "collapsed", navbar: "static", content: "wide", dir: "rtl", primary: "#7367f0" });
  assert.equal(validateAppearanceDefaults({ ...ok, semiDark: "auto", primary: "" }).semiDark, null);
  assert.equal(validateAppearanceDefaults({ ...ok, primary: "" }).primary, null);
  assert.throws(() => validateAppearanceDefaults({ ...ok, mode: "neon" }), PrefsError);
  assert.throws(() => validateAppearanceDefaults({ ...ok, primary: "purple" }), PrefsError);
  assert.throws(() => validateAppearanceDefaults({ ...ok, semiDark: "maybe" }), PrefsError);
  assert.throws(() => validateAppearanceDefaults({}), PrefsError);
});
