import sharp, { type OverlayOptions } from "sharp";
import { legibilityScore, logoLuminance } from "./logo.ts";

import { DEFAULT_WALL_AREA, type WallArea } from "./wall-area.ts";
/** Where the logo goes on the wall, as fractions of the image (defined in wall-area.ts, which the browser editor shares). */
export { DEFAULT_WALL_AREA, type WallArea };

export type CompositeResult = { image: Buffer; legibility: number; plate: boolean };

/**
 * Places the logo on the wall as its own layer. The AI never draws the logo, so it is always exact.
 * Adds a soft shadow, a slight wall-light sweep and (when contrast is low) a rounded backing plate.
 */
export const compositeLogo = async (scene: Buffer, logoPng: Buffer, opts: { wallColor: string; area?: WallArea }): Promise<CompositeResult> => {
  const meta = await sharp(scene).metadata();
  const W = meta.width ?? 1920, H = meta.height ?? 1080;
  const a = opts.area ?? DEFAULT_WALL_AREA;
  const box = { w: Math.round(a.w * W), h: Math.round(a.h * H) };
  const left = Math.round(a.x * W), top = Math.round(a.y * H);

  const lum = await logoLuminance(logoPng);
  const legibility = legibilityScore(lum, opts.wallColor);
  const plate = legibility < 45;

  const padX = Math.round(box.w * 0.08), padY = Math.round(box.h * 0.12);
  const inner = await sharp(logoPng).resize({ width: box.w - padX * 2, height: box.h - padY * 2, fit: "inside" }).png().toBuffer();
  const im = await sharp(inner).metadata();
  const lw = im.width ?? 1, lh = im.height ?? 1;
  const pw = lw + padX * 2, ph = lh + padY * 2;

  const layers: OverlayOptions[] = [];
  // soft rounded shadow under the sign (only when there is a plate)
  if (plate) {
    const sw = pw + 48, sh = ph + 48;
    const shadowSvg = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${sw}" height="${sh}"><rect x="24" y="24" width="${pw}" height="${ph}" rx="${Math.round(ph * 0.12)}" fill="#000" fill-opacity="0.35"/></svg>`);
    layers.push({ input: await sharp(shadowSvg).blur(10).png().toBuffer(), left: left - 24 + 6, top: top - 24 + 10 });
  }
  if (plate) {
    const dark = lum > 0.5;
    const fill = dark ? "#1b1f27" : "#ffffff";
    const svg = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${pw}" height="${ph}"><rect width="${pw}" height="${ph}" rx="${Math.round(ph * 0.12)}" fill="${fill}" fill-opacity="0.94"/></svg>`);
    layers.push({ input: svg, left, top });
  } else {
    // a faint shadow of the logo itself for depth
    const sh = await sharp(inner).ensureAlpha().modulate({ brightness: 0 }).blur(4).linear([1, 1, 1, 0.35], [0, 0, 0, 0]).png().toBuffer();
    layers.push({ input: sh, left: left + padX + 3, top: top + padY + 5, blend: "over" });
  }
  layers.push({ input: inner, left: left + padX, top: top + padY });
  if (plate) {
    // a light sweep across the plate, clipped to its rounded shape
    const sweep = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${pw}" height="${ph}"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="0.4"><stop offset="0" stop-color="#fff" stop-opacity="0.16"/><stop offset="0.5" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="0.10"/></linearGradient></defs><rect width="${pw}" height="${ph}" rx="${Math.round(ph * 0.12)}" fill="url(#g)"/></svg>`);
    layers.push({ input: sweep, left, top });
  }

  const image = await sharp(scene).composite(layers).png().toBuffer();
  return { image, legibility, plate };
};
