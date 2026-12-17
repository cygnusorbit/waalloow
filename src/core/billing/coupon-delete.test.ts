import assert from "node:assert/strict";
import { test } from "node:test";
import { couponDeleteBlock } from "./coupons.ts";

test("an unused coupon can be deleted", () => {
  assert.equal(couponDeleteBlock({ used: 0 }, 0), null);
});

test("a coupon that was used is kept, and the reason says to turn it off", () => {
  assert.match(couponDeleteBlock({ used: 3 }, 0) ?? "", /used on 3 orders\. Turn it off instead/);
  assert.match(couponDeleteBlock({ used: 0 }, 1) ?? "", /used on 1 order\. Turn it off instead/);
});
