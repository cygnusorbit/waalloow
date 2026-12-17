import assert from "node:assert/strict";
import { test } from "node:test";
import { freeFlowCallback, readFreeFlow } from "./magic-flow.ts";

test("the free flow words survive the trip through a sign-in link", () => {
  const cb = freeFlowCallback("/app/backscreen/create", { brandName: "Café & Co\n", name: "Sam O'Neil" });
  const url = `https://x.test/api/auth/magic-link/verify?token=abc&callbackURL=${encodeURIComponent(cb)}`;
  assert.deepEqual(readFreeFlow(url), { brandName: "Café & Co", name: "Sam O'Neil" });
});

test("an ordinary sign-in link is not the free flow", () => {
  assert.equal(readFreeFlow(`https://x.test/v?token=a&callbackURL=${encodeURIComponent("/welcome?next=%2Fapp")}`), null);
  assert.equal(readFreeFlow("https://x.test/v?token=a"), null);
  assert.equal(readFreeFlow("not a url"), null);
});
