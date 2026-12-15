import assert from "node:assert/strict";
import { test } from "node:test";
import sharp from "sharp";
import { compositeLogo } from "./compositor.ts";
import { toExportJpeg } from "./export.ts";
import { cleanLogo, legibilityScore, LogoError, luminance, makeWordmark, validateLogoFile } from "./logo.ts";

const solid = (w: number, h: number, color: string) => sharp({ create: { width: w, height: h, channels: 3, background: color } }).png().toBuffer();

test("validateLogoFile accepts images and refuses junk, empty and big files", async () => {
  await validateLogoFile(await solid(10, 10, "#ff0000"));
  await assert.rejects(validateLogoFile(Buffer.from("hello")), LogoError);
  await assert.rejects(validateLogoFile(Buffer.alloc(0)), LogoError);
  await assert.rejects(validateLogoFile(Buffer.alloc(3 * 1024 * 1024)), /smaller than 2 MB/);
  const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"><rect width="10" height="10"/></svg>');
  await assert.rejects(validateLogoFile(svg), LogoError, "SVG is not accepted");
});

test("cleanLogo removes a plain background and trims the border", async () => {
  const mark = await solid(60, 30, "#0033cc");
  const jpgLike = await sharp({ create: { width: 200, height: 120, channels: 3, background: "#ffffff" } }).composite([{ input: mark, left: 70, top: 45 }]).png().toBuffer();
  const out = await cleanLogo(jpgLike);
  const m = await sharp(out).metadata();
  assert.ok((m.width ?? 0) <= 70 && (m.height ?? 0) <= 40, `trimmed, got ${m.width}x${m.height}`);
  const { data } = await sharp(out).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  assert.ok(data.some((_, i) => i % 4 === 3 && data[i]! === 255), "logo pixels stay opaque");
});

test("makeWordmark draws the name", async () => {
  const w = await makeWordmark("Acme Co");
  const m = await sharp(w).metadata();
  assert.ok((m.width ?? 0) > 100 && (m.height ?? 0) > 20);
});

test("legibility score is high for contrast and low for same colour", () => {
  assert.ok(legibilityScore(luminance("#ffffff"), "#102030") > 70);
  assert.ok(legibilityScore(luminance("#336699"), "#336699") < 5);
});

test("compositeLogo keeps the scene size and adds a plate when contrast is low", async () => {
  const scene = await solid(1920, 1080, "#ffffff");
  const whiteLogo = await sharp({ create: { width: 300, height: 100, channels: 4, background: { r: 255, g: 255, b: 255, alpha: 1 } } }).png().toBuffer();
  const low = await compositeLogo(scene, whiteLogo, { wallColor: "#ffffff" });
  assert.equal(low.plate, true);
  assert.ok(low.legibility < 45);
  const m = await sharp(low.image).metadata();
  assert.deepEqual([m.width, m.height], [1920, 1080]);
  const darkWall = await solid(1920, 1080, "#102030");
  const ok = await compositeLogo(darkWall, whiteLogo, { wallColor: "#102030" });
  assert.equal(ok.plate, false);
  assert.notDeepEqual(ok.image, darkWall, "logo pixels changed the scene");
});

test("toExportJpeg is exactly 1920x1080 and mirror flips it", async () => {
  const left = await sharp({ create: { width: 400, height: 1000, channels: 3, background: "#ff0000" } }).png().toBuffer();
  const img = await sharp({ create: { width: 2000, height: 1000, channels: 3, background: "#0000ff" } }).composite([{ input: left, left: 0, top: 0 }]).png().toBuffer();
  const normal = await toExportJpeg(img);
  const mirrored = await toExportJpeg(img, { mirror: true });
  const meta = await sharp(normal).metadata();
  assert.deepEqual([meta.format, meta.width, meta.height], ["jpeg", 1920, 1080]);
  const px = async (b: Buffer, x: number) => (await sharp(b).extract({ left: x, top: 10, width: 1, height: 1 }).raw().toBuffer())[0]!;
  assert.ok((await px(normal, 20)) > 200, "red block at the left");
  assert.ok((await px(mirrored, 20)) < 80, "not at the left when mirrored");
});
