import assert from "node:assert/strict";
import { test } from "node:test";
import sharp from "sharp";
import { crop, cropBox, ImageToolError, readImage, removeFlatBackground, upscale, vectorize } from "./tools.ts";

const solid = (w: number, h: number, rgb: [number, number, number]) => sharp({ create: { width: w, height: h, channels: 3, background: { r: rgb[0], g: rgb[1], b: rgb[2] } } }).png().toBuffer();

/** White 120x80 picture with a red 40x40 square in the middle (and a white hole inside it). */
const logo = async () => {
  const red = await sharp({ create: { width: 40, height: 40, channels: 3, background: { r: 200, g: 20, b: 20 } } }).png().toBuffer();
  const hole = await sharp({ create: { width: 10, height: 10, channels: 3, background: { r: 255, g: 255, b: 255 } } }).png().toBuffer();
  return sharp({ create: { width: 120, height: 80, channels: 3, background: "#ffffff" } })
    .composite([{ input: red, left: 40, top: 20 }, { input: hole, left: 55, top: 35 }])
    .png()
    .toBuffer();
};

test("readImage accepts real images and refuses other files", async () => {
  const info = await readImage(await solid(30, 20, [1, 2, 3]));
  assert.deepEqual([info.format, info.width, info.height], ["png", 30, 20]);
  await assert.rejects(() => readImage(Buffer.from("not an image")), ImageToolError);
  await assert.rejects(() => readImage(Buffer.alloc(0)), ImageToolError);
});

test("upscale multiplies the size and refuses a result that is too large", async () => {
  const r = await upscale(await solid(30, 20, [9, 9, 9]), 4);
  assert.deepEqual([r.width, r.height], [120, 80]);
  const meta = await sharp(r.data).metadata();
  assert.deepEqual([meta.width, meta.height], [120, 80]);
  await assert.rejects(async () => upscale(await solid(30, 20, [9, 9, 9]), 3), ImageToolError);
  await assert.rejects(async () => upscale(await solid(3000, 10, [9, 9, 9]), 4), /larger than/);
});

test("cropBox gives the biggest box of the ratio, placed by focus", () => {
  assert.deepEqual(cropBox(200, 100, "1:1", "center"), { left: 50, top: 0, width: 100, height: 100 });
  assert.deepEqual(cropBox(200, 100, "1:1", "left"), { left: 0, top: 0, width: 100, height: 100 });
  assert.deepEqual(cropBox(200, 100, "1:1", "right"), { left: 100, top: 0, width: 100, height: 100 });
  assert.deepEqual(cropBox(100, 200, "16:9", "top"), { left: 0, top: 0, width: 100, height: 56 });
  assert.deepEqual(cropBox(100, 200, "16:9", "bottom"), { left: 0, top: 144, width: 100, height: 56 });
});

test("crop cuts to the shape, can set a width, and refuses bad options", async () => {
  const r = await crop(await logo(), { ratio: "1:1", focus: "center" });
  assert.deepEqual([r.width, r.height], [80, 80]);
  const wide = await crop(await logo(), { ratio: "16:9", focus: "top", outputWidth: 320 });
  assert.deepEqual([wide.width, wide.height], [320, 181], "120x68 box (16:9 of 120 wide), scaled to 320 wide");
  await assert.rejects(async () => crop(await logo(), { ratio: "5:7", focus: "center" }), ImageToolError);
  await assert.rejects(async () => crop(await logo(), { ratio: "1:1", focus: "middle" }), ImageToolError);
  await assert.rejects(async () => crop(await logo(), { ratio: "1:1", focus: "center", outputWidth: 5 }), ImageToolError);
});

test("removeFlatBackground clears the connected background and keeps the same colour inside the subject", async () => {
  const r = await removeFlatBackground(await logo());
  const { data, info } = await sharp(r.data).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const alphaAt = (x: number, y: number) => data[(y * info.width + x) * 4 + 3]!;
  assert.equal(alphaAt(2, 2), 0, "corner is transparent");
  assert.equal(alphaAt(60, 30), 255, "red square stays");
  assert.equal(alphaAt(60, 40), 255, "white hole inside the red square stays, it is not connected to the edge");
});

test("removeFlatBackground refuses busy pictures and pictures that are already transparent", async () => {
  const noise = await sharp({ create: { width: 40, height: 40, channels: 3, background: "#ffffff" } })
    .composite([{ input: await solid(20, 20, [0, 0, 0]), left: 0, top: 0 }, { input: await solid(20, 20, [30, 160, 30]), left: 20, top: 20 }])
    .png()
    .toBuffer();
  await assert.rejects(() => removeFlatBackground(noise), /plain background colour/);
  const clear = await sharp({ create: { width: 10, height: 10, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } }).png().toBuffer();
  await assert.rejects(() => removeFlatBackground(clear), /already has a transparent/);
  await assert.rejects(async () => removeFlatBackground(await solid(10, 10, [5, 5, 5])), ImageToolError);
});

test("vectorize returns an SVG with shapes", async () => {
  const r = await vectorize(await logo());
  const svg = r.data.toString("utf8");
  assert.ok(svg.startsWith("<svg"));
  assert.ok(svg.includes("<path"));
  assert.equal(r.mime, "image/svg+xml");
  assert.ok(!/<script|onload=/i.test(svg));
});
