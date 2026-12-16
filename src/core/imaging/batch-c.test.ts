import assert from "node:assert/strict";
import { test } from "node:test";
import sharp from "sharp";
import { makeMockup, MOCKUP_COLORS, MOCKUP_TEMPLATES } from "./mockup.ts";
import { makePoster, POSTER_MAX, posterShape, posterText } from "./poster.ts";
import { ImageToolError } from "./tools.ts";

const solid = (w: number, h: number, c: string) => sharp({ create: { width: w, height: h, channels: 3, background: c } }).png().toBuffer();
const logo = () => sharp({ create: { width: 300, height: 120, channels: 3, background: "#ffffff" } }).composite([{ input: { create: { width: 100, height: 100, channels: 3, background: "#c0262d" } }, left: 100, top: 10 }]).png().toBuffer();

test("brand mockup: every product and colour gives a 1600 x 1200 picture with the logo's colour in it", async () => {
  const l = await logo();
  for (const t of MOCKUP_TEMPLATES) {
    const out = await makeMockup(l, t.key, MOCKUP_COLORS[0].key);
    assert.deepEqual([out.width, out.height, out.mime], [1600, 1200, "image/png"]);
    const { data, info } = await sharp(out.data).raw().toBuffer({ resolveWithObject: true });
    assert.deepEqual([info.width, info.height], [1600, 1200]);
    let red = 0;
    for (let i = 0; i < data.length; i += info.channels) if (data[i]! > 170 && data[i + 1]! < 70 && data[i + 2]! < 80) red++;
    assert.ok(red > 3000, `${t.key}: the red logo is visible (${red} pixels)`);
  }
});

test("brand mockup: only listed products and colours, and only real pictures", async () => {
  const l = await logo();
  await assert.rejects(() => makeMockup(l, "spaceship", "sand"), ImageToolError);
  await assert.rejects(() => makeMockup(l, "card", "#ff0000"), ImageToolError);
  await assert.rejects(() => makeMockup(Buffer.from("nope"), "card", "sand"), ImageToolError);
});

test("poster text: headline is required, lengths are limited, line breaks are removed", () => {
  assert.deepEqual(posterText({ headline: "  Big \n sale ", subtitle: undefined }), { headline: "Big sale", subtitle: "", details: "" });
  assert.throws(() => posterText({ headline: "   " }), ImageToolError);
  assert.throws(() => posterText({ headline: "x".repeat(POSTER_MAX.headline + 1) }), /under 60/);
  assert.throws(() => posterText({ headline: "ok", details: "y".repeat(POSTER_MAX.details + 1) }), /under 120/);
});

test("poster: every shape and layout is the exact size and text changes the pixels", async () => {
  const bg = await solid(640, 480, "#4a7fb5");
  const text = posterText({ headline: "Summer Sale <50% & more>", subtitle: "Two weekends only", details: "12-14 June" });
  for (const shape of ["portrait", "square", "wide"]) {
    for (const layout of ["centered", "bottom", "left"]) {
      const p = await makePoster(bg, { shape, layout, scheme: "light-on-dark", text });
      const want = posterShape(shape);
      assert.deepEqual([p.width, p.height], [want.width, want.height], `${shape}/${layout}`);
      const meta = await sharp(p.data).metadata();
      assert.deepEqual([meta.width, meta.height], [want.width, want.height]);
    }
  }
  const plain = await makePoster(bg, { shape: "square", layout: "centered", scheme: "dark-on-light", text });
  const other = await makePoster(bg, { shape: "square", layout: "centered", scheme: "dark-on-light", text: posterText({ headline: "Different words" }) });
  assert.notDeepEqual(plain.data, other.data, "other words give another picture");
});

test("poster: a very long headline is made smaller to fit and still saves", async () => {
  const bg = await solid(400, 400, "#222222");
  const long = posterText({ headline: "Wholesome Handmade Sourdough Bread Baking Workshop Weekend" , subtitle: "S".repeat(100), details: "D".repeat(120) });
  const p = await makePoster(bg, { shape: "wide", layout: "left", scheme: "ocean", text: long });
  assert.equal(p.height, 1012);
});

test("poster: unknown options are refused", async () => {
  const bg = await solid(100, 100, "#fff");
  const text = posterText({ headline: "Hi" });
  await assert.rejects(() => makePoster(bg, { shape: "tiny", layout: "centered", scheme: "ocean", text }), ImageToolError);
  await assert.rejects(() => makePoster(bg, { shape: "square", layout: "diagonal", scheme: "ocean", text }), ImageToolError);
  await assert.rejects(() => makePoster(bg, { shape: "square", layout: "left", scheme: "rainbow", text }), ImageToolError);
  await assert.rejects(() => makePoster(Buffer.from("nope"), { shape: "square", layout: "left", scheme: "ocean", text }), ImageToolError);
});
