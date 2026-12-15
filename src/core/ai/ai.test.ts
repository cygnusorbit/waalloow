import assert from "node:assert/strict";
import { test } from "node:test";
import sharp from "sharp";
import { getImageProvider } from "./image-provider.ts";
import "./mock-provider.ts";
import { shade } from "./mock-provider.ts";
import { makeWatermarkedSample } from "./watermark.ts";

test("mock provider returns a PNG of the requested size", async () => {
  const png = await getImageProvider("mock").generateBackdrop({ brandName: "Acme <&> Co", brandColor: "#336699", style: "modern", width: 640, height: 360 });
  const meta = await sharp(png).metadata();
  assert.equal(meta.format, "png");
  assert.equal(meta.width, 640);
  assert.equal(meta.height, 360);
});

test("unknown provider is an error", () => {
  assert.throws(() => getImageProvider("nope"), /No image provider/);
});

test("watermarked sample is a smaller JPEG and differs from the original", async () => {
  const png = await getImageProvider("mock").generateBackdrop({ brandName: "Acme", brandColor: "#cc3300", style: "loft", width: 1920, height: 1080 });
  const sample = await makeWatermarkedSample(png, 800);
  const meta = await sharp(sample).metadata();
  assert.equal(meta.format, "jpeg");
  assert.equal(meta.width, 800);
  assert.ok(sample.length < png.length);
  const plain = await sharp(png).resize({ width: 800 }).jpeg({ quality: 72 }).toBuffer();
  assert.ok(!sample.equals(plain), "watermark must change the pixels");
});

test("shade stays a valid colour", () => {
  assert.match(shade("#336699", -0.35), /^#[0-9a-f]{6}$/);
  assert.match(shade("#000000", 0.5), /^#[0-9a-f]{6}$/);
  assert.equal(shade("#ffffff", 0.5), "#ffffff");
});
