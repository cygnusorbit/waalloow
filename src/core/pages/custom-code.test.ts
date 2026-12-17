import assert from "node:assert/strict";
import { test } from "node:test";
import { customCodeOf } from "./custom-code.ts";

const block = (js: string) => ({ type: "CustomCode", props: { id: "a", html: "<p>x</p>", css: "", js } });

test("customCodeOf ignores other blocks and sees changes in CustomCode blocks, also inside zones", () => {
  const plain = { content: [{ type: "Hero", props: { id: "h" } }], root: {} };
  assert.equal(customCodeOf(plain), "[]");
  assert.equal(customCodeOf(null), "[]");
  const a = { content: [block("1")], root: {} };
  const b = { content: [block("2")], root: {} };
  assert.notEqual(customCodeOf(a), customCodeOf(b));
  assert.equal(customCodeOf(a), customCodeOf(structuredClone(a)));
  assert.notEqual(customCodeOf({ content: [], root: {}, zones: { z: [block("1")] } }), "[]");
});
