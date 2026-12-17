import assert from "node:assert/strict";
import { test } from "node:test";
import { BACK, CIRC, CYCLE, frameAt, HOLD, WIPE } from "./hero-timeline.ts";

test("the wipe starts at the right edge with an empty ring and ends at the left edge with a full ring", () => {
  const a = frameAt(0);
  assert.equal(a.pos, 100);
  assert.equal(a.offset, CIRC);
  const b = frameAt(WIPE - 1);
  assert.ok(b.pos < 0.01 && b.offset < 0.1);
});

test("the hold keeps the slider at the left with the ring full", () => {
  const f = frameAt(WIPE + HOLD / 2);
  assert.deepEqual([f.pos, f.offset, f.phase], [0, 0, "hold"]);
});

test("the slide back bounces: it passes 65, dips below it, then ends at the right edge", () => {
  const at = (b: number) => frameAt(WIPE + HOLD + b * BACK).pos;
  assert.ok(at(0.38) > 64.9 && at(0.38) <= 65.0001);
  assert.ok(at(0.64) < at(0.38));
  assert.ok(at(0.999) > 99);
  assert.equal(frameAt(CYCLE - 0.0001).phase, "back");
});

test("the slider position always stays between 0 and 100", () => {
  for (let t = 0; t < CYCLE; t += 17) {
    const { pos } = frameAt(t);
    assert.ok(pos >= 0 && pos <= 100, `t=${t} pos=${pos}`);
  }
});
