import assert from "node:assert/strict";
import { test } from "node:test";
import { withUnsubscribe } from "./send.ts";

test("marketing mail gets a link in both bodies and a List-Unsubscribe header", () => {
  const m = withUnsubscribe({ to: "a@b.co", subject: "Hi", text: "Hello", html: "<p>Hello</p>" }, "https://x.test/unsubscribe?t=1&u=2");
  assert.match(m.text, /Unsubscribe: https:\/\/x\.test/);
  assert.match(m.html, /href="https:\/\/x\.test\/unsubscribe\?t=1&amp;u=2"/);
  assert.equal(m.headers?.["List-Unsubscribe"], "<https://x.test/unsubscribe?t=1&u=2>");
});
