import assert from "node:assert/strict";
import { test } from "node:test";
import { cleanListInput, MailingListError } from "./mailing-list-input.ts";

test("a name and description are trimmed and spaces inside the name are squeezed", () => {
  assert.deepEqual(cleanListInput({ name: "  Product   news ", description: "  Monthly updates " }), { name: "Product news", description: "Monthly updates" });
});

test("the description may be empty or missing", () => {
  assert.deepEqual(cleanListInput({ name: "Beta", description: "" }), { name: "Beta", description: "" });
  assert.deepEqual(cleanListInput({ name: "Beta", description: null }), { name: "Beta", description: "" });
});

test("an empty name, a name over 80 characters and a description over 300 are refused in words", () => {
  assert.throws(() => cleanListInput({ name: "   ", description: "" }), (e) => e instanceof MailingListError && e.message === "Type a name for the mailing list.");
  assert.throws(() => cleanListInput({ name: "x".repeat(81), description: "" }), /at most 80/);
  assert.throws(() => cleanListInput({ name: "ok", description: "y".repeat(301) }), /at most 300/);
  assert.equal(cleanListInput({ name: "x".repeat(80), description: "y".repeat(300) }).name.length, 80);
});
