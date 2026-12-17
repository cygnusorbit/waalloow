import assert from "node:assert/strict";
import { test } from "node:test";
import { BackdropError, cleanBackdropInput } from "./library-input.ts";

const spot = { x: "70", y: "200", w: "300", h: "240" };

test("a name is trimmed and squeezed, and the spot is kept", () => {
  assert.deepEqual(cleanBackdropInput({ name: "  Modern   office ", ...spot }), { name: "Modern office", wall: { x: 70, y: 200, w: 300, h: 240 } });
});

test("an empty or long name and a bad spot are refused in words", () => {
  assert.throws(() => cleanBackdropInput({ name: "  ", ...spot }), (e) => e instanceof BackdropError && e.message === "Type a name for the backdrop.");
  assert.throws(() => cleanBackdropInput({ name: "x".repeat(81), ...spot }), /at most 80/);
  assert.throws(() => cleanBackdropInput({ name: "ok", ...spot, w: "5" }), (e) => e instanceof BackdropError && /too small/.test(e.message));
});
