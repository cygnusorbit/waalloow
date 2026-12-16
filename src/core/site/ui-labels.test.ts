import assert from "node:assert/strict";
import { test } from "node:test";
import { changedLabels, DEFAULT_UI_LABELS, labelsFromStored, MAX_LABEL, UI_LABEL_FIELDS, UiLabelsError, validateUiLabels } from "./ui-labels.ts";

test("interface labels: every field has a short default", () => {
  assert.ok(UI_LABEL_FIELDS.length >= 4);
  for (const f of UI_LABEL_FIELDS) {
    assert.ok(f.default.length > 0 && f.default.length <= MAX_LABEL, f.key);
    assert.equal(DEFAULT_UI_LABELS[f.key], f.default);
  }
});

test("interface labels: blank boxes use the default and values are trimmed", () => {
  const v = validateUiLabels({ searchPlaceholder: "  Find a page  ", searchEmpty: "   ", account: "" });
  assert.equal(v.searchPlaceholder, "Find a page");
  assert.equal(v.searchEmpty, DEFAULT_UI_LABELS.searchEmpty);
  assert.equal(v.account, DEFAULT_UI_LABELS.account);
  assert.equal(v.openMenu, DEFAULT_UI_LABELS.openMenu);
});

test("interface labels: too long or with control characters is refused", () => {
  assert.throws(() => validateUiLabels({ account: "x".repeat(MAX_LABEL + 1) }), UiLabelsError);
  assert.throws(() => validateUiLabels({ account: "a\nb" }), UiLabelsError);
  assert.throws(() => validateUiLabels({ account: "a\u0000b" }), UiLabelsError);
  assert.equal(validateUiLabels({ account: "x".repeat(MAX_LABEL) }).account.length, MAX_LABEL);
});

test("interface labels: only changed labels are stored, and stored data is read safely", () => {
  assert.deepEqual(changedLabels({ ...DEFAULT_UI_LABELS }), {});
  assert.deepEqual(changedLabels({ ...DEFAULT_UI_LABELS, account: "Me" }), { account: "Me" });
  const read = labelsFromStored({ account: "Me", searchPlaceholder: 42, searchEmpty: "x".repeat(MAX_LABEL + 1), openMenu: "a\nb" });
  assert.equal(read.account, "Me");
  assert.equal(read.searchPlaceholder, DEFAULT_UI_LABELS.searchPlaceholder);
  assert.equal(read.searchEmpty, DEFAULT_UI_LABELS.searchEmpty);
  assert.equal(read.openMenu, DEFAULT_UI_LABELS.openMenu);
  assert.deepEqual(labelsFromStored(null), DEFAULT_UI_LABELS);
  assert.deepEqual(labelsFromStored("nope"), DEFAULT_UI_LABELS);
});

test("interface labels: every field is in a named group and keys are unique", () => {
  assert.equal(new Set(UI_LABEL_FIELDS.map((f) => f.key)).size, UI_LABEL_FIELDS.length);
  for (const f of UI_LABEL_FIELDS) assert.ok(f.group.length > 0, f.key);
});
