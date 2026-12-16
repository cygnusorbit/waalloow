import assert from "node:assert/strict";
import { test } from "node:test";
import sharp from "sharp";
import { cleanPrompt, enhance, expandBox, finishExpand, generateSize, MAX_PROMPT_CHARS, planExpand, restylePrompt } from "./ai-tools.ts";
import { ImageToolError } from "./tools.ts";

const picture = (w: number, h: number) => sharp({ create: { width: w, height: h, channels: 3, background: { r: 10, g: 120, b: 200 } } }).png().toBuffer();

test("prompts: cleaned to one line, empty and long ones refused", () => {
  assert.equal(cleanPrompt("  a  red\n door \t"), "a red door");
  assert.throws(() => cleanPrompt("   "), ImageToolError);
  assert.throws(() => cleanPrompt("x".repeat(MAX_PROMPT_CHARS + 1)), /under 500/);
});

test("generate sizes and restyles accept only the listed keys", () => {
  assert.deepEqual(generateSize("wide"), { width: 1344, height: 768 });
  assert.throws(() => generateSize("huge"), ImageToolError);
  assert.match(restylePrompt("pencil"), /pencil sketch/);
  assert.throws(() => restylePrompt("x"), ImageToolError);
});

test("expand box: smallest canvas of the shape, picture centred", () => {
  assert.deepEqual(expandBox(100, 100, "16:9"), { canvasWidth: 178, canvasHeight: 100, left: 39, top: 0 });
  assert.deepEqual(expandBox(160, 90, "1:1"), { canvasWidth: 160, canvasHeight: 160, left: 0, top: 35 });
});

test("expand image: original pixels are put back exactly in the middle", async () => {
  const plan = await planExpand(await picture(100, 100), "16:9");
  assert.deepEqual([plan.canvasWidth, plan.canvasHeight], [178, 100]);
  const painted = await sharp({ create: { width: 50, height: 30, channels: 3, background: { r: 250, g: 0, b: 0 } } }).png().toBuffer();
  const out = await finishExpand(plan, painted);
  const { data, info } = await sharp(out.data).raw().toBuffer({ resolveWithObject: true });
  const px = (x: number, y: number) => [...data.subarray((y * info.width + x) * info.channels, (y * info.width + x) * info.channels + 3)];
  assert.deepEqual(px(plan.left + 50, 50), [10, 120, 200], "centre is the original");
  assert.ok(px(2, 50)[0] > 200, "edge is the painted area");
  await assert.rejects(() => planExpand(out.data, "16:9"), /already has that shape/);
  await assert.rejects(() => planExpand(Buffer.from("nope"), "16:9"), ImageToolError);
});

test("enhance keeps the size", async () => {
  const out = await enhance(await picture(64, 48));
  assert.deepEqual([out.width, out.height, out.mime], [64, 48, "image/png"]);
});
