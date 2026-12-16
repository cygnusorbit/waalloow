import assert from "node:assert/strict";
import { test } from "node:test";
import sharp from "sharp";
import { logoChoices, logoText, makeLogo } from "./logo-designer.ts";
import { ImageToolError } from "./tools.ts";

const icon = () => sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512"><rect width="512" height="512" fill="#fff"/><circle cx="256" cy="230" r="130" fill="#1565c0"/><rect x="200" y="330" width="112" height="90" fill="#ef6c00"/></svg>`)).png().toBuffer();

test("logo text: name required, limits and characters are checked", () => {
  assert.deepEqual(logoText({ name: "  Blue \n Fox ", tagline: "Fast", about: undefined }), { name: "Blue Fox", tagline: "Fast", about: "" });
  assert.throws(() => logoText({ name: "  " }), ImageToolError);
  assert.throws(() => logoText({ name: "x".repeat(41) }), /under 40/);
  assert.throws(() => logoText({ name: "Fox 狐" }), /Latin letters/);
});

test("logo choices: only listed styles, colours and layouts", () => {
  assert.equal(logoChoices({ style: "modern", palette: "ocean", layout: "above" }).layout.key, "above");
  assert.throws(() => logoChoices({ style: "x", palette: "ocean", layout: "above" }), ImageToolError);
});

test("logo: every layout gives a PNG and an SVG made of outlines, with no text element", async () => {
  const text = logoText({ name: "Blue Fox <&> Co", tagline: "Fast and friendly", about: "pet shop" });
  const pic = await icon();
  for (const layout of ["above", "side", "name"]) {
    const out = await makeLogo(pic, { text, layout, palette: "ocean" });
    const svg = out.svg.data.toString("utf8");
    assert.ok(svg.startsWith("<svg "), layout);
    assert.ok(svg.includes("<path"), layout);
    assert.ok(!svg.includes("<text"), `${layout}: the name is outlines, not text`);
    assert.ok(!svg.includes("Blue Fox"), `${layout}: typed words are not copied into the file`);
    const meta = await sharp(out.data).metadata();
    assert.equal(meta.format, "png");
    assert.ok(meta.hasAlpha);
    assert.ok(meta.width === 1600, `${layout}: 1600 px wide (${meta.width})`);
    assert.deepEqual([out.mime, out.svg.mime], ["image/png", "image/svg+xml"]);
  }
});

test("logo: an icon with a busy background is refused", async () => {
  const noisy = await sharp({ create: { width: 256, height: 256, channels: 3, background: "#123456" } }).png().toBuffer();
  await assert.rejects(() => makeLogo(noisy, { text: logoText({ name: "Fox" }), layout: "above", palette: "mono" }), ImageToolError);
});

test("logo: Name only needs no icon", async () => {
  const out = await makeLogo(null, { text: logoText({ name: "Fox" }), layout: "name", palette: "forest" });
  assert.ok(out.width > 0 && out.svg.data.length > 0);
});
