import assert from "node:assert/strict";
import { test } from "node:test";
import sharp from "sharp";
import { finishHeadshot, headshotChoices, headshotPrompt } from "./headshot.ts";
import { ImageToolError } from "./tools.ts";

test("headshot choices: only listed looks and clothing", () => {
  const c = headshotChoices({ look: "office", clothing: "suit" });
  assert.match(headshotPrompt(c.look, c.clothing), /same person/);
  assert.throws(() => headshotChoices({ look: "beach", clothing: "suit" }), ImageToolError);
  assert.throws(() => headshotChoices({ look: "office", clothing: "cape" }), ImageToolError);
});

test("headshot result: 1200 x 1500 PNG from any shape; a non-picture is refused", async () => {
  for (const [w, h] of [[800, 600], [600, 900], [1000, 1000]] as const) {
    const src = await sharp({ create: { width: w, height: h, channels: 3, background: "#8899aa" } }).png().toBuffer();
    const out = await finishHeadshot(src);
    const meta = await sharp(out.data).metadata();
    assert.deepEqual([out.width, out.height, out.mime, meta.width, meta.height, meta.format], [1200, 1500, "image/png", 1200, 1500, "png"]);
  }
  await assert.rejects(() => finishHeadshot(Buffer.from("nope")), ImageToolError);
});
