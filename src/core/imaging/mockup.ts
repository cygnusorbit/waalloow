import sharp from "sharp";
import { compositeLogo, type WallArea } from "./compositor.ts";
import { cleanLogo } from "./logo.ts";
import { MOCKUP_COLORS, MOCKUP_TEMPLATES, type MockupColor, type MockupTemplate } from "./studio-options.ts";
import { ImageToolError, readImage } from "./tools.ts";

export { MOCKUP_COLORS, MOCKUP_TEMPLATES };
export type { MockupColor, MockupTemplate };

const W = 1600, H = 1200;

type Scene = { svg: string; object: string; area: WallArea };

/**
 * The scenes are drawn here with plain shapes (no stock photos, nothing copied from anyone), so the logo is always the customer's
 * own picture and always exact. `object` is the colour the logo sits on, which decides whether a backing plate is needed.
 */
const scene = (template: MockupTemplate, base: string): Scene => {
  const frame = (inner: string) => `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><defs><linearGradient id="bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${base}"/><stop offset="1" stop-color="${base}" stop-opacity="0.78"/></linearGradient><filter id="soft" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="14"/></filter></defs><rect width="${W}" height="${H}" fill="url(#bg)"/>${inner}</svg>`;
  switch (template) {
    case "card":
      return {
        object: "#ffffff",
        area: { x: 0.26, y: 0.3, w: 0.26, h: 0.3 },
        svg: frame(`<rect x="270" y="300" width="1100" height="620" rx="26" fill="#000" fill-opacity="0.28" filter="url(#soft)"/><rect x="240" y="260" width="1100" height="620" rx="22" fill="#ffffff"/><rect x="760" y="420" width="440" height="22" rx="11" fill="#c9ccd3"/><rect x="760" y="470" width="360" height="16" rx="8" fill="#dcdfe5"/><rect x="760" y="640" width="420" height="16" rx="8" fill="#dcdfe5"/><rect x="760" y="680" width="300" height="16" rx="8" fill="#dcdfe5"/>`),
      };
    case "mug":
      return {
        object: "#ffffff",
        area: { x: 0.3, y: 0.34, w: 0.28, h: 0.28 },
        svg: frame(`<ellipse cx="740" cy="1040" rx="420" ry="46" fill="#000" fill-opacity="0.25" filter="url(#soft)"/><path d="M1090 430 C1330 410 1330 800 1090 800" fill="none" stroke="#ffffff" stroke-width="58" stroke-linecap="round"/><rect x="340" y="280" width="760" height="760" rx="70" fill="#ffffff"/><ellipse cx="720" cy="280" rx="380" ry="56" fill="#ececec"/><ellipse cx="720" cy="284" rx="330" ry="40" fill="#8a5a3c"/>`),
      };
    case "sign":
      return {
        object: base,
        area: { x: 0.25, y: 0.26, w: 0.5, h: 0.4 },
        svg: frame(`<rect x="0" y="880" width="${W}" height="320" fill="#000" fill-opacity="0.12"/><rect x="0" y="870" width="${W}" height="10" fill="#000" fill-opacity="0.18"/>`),
      };
    case "shirt":
      return {
        object: "#f4f4f2",
        area: { x: 0.37, y: 0.3, w: 0.26, h: 0.26 },
        svg: frame(`<path d="M520 170 L330 280 L180 470 L300 570 L400 480 L400 1060 L1200 1060 L1200 480 L1300 570 L1420 470 L1270 280 L1080 170 C1040 250 960 290 800 290 C640 290 560 250 520 170 Z" fill="#000" fill-opacity="0.22" transform="translate(14 20)" filter="url(#soft)"/><path d="M520 170 L330 280 L180 470 L300 570 L400 480 L400 1060 L1200 1060 L1200 480 L1300 570 L1420 470 L1270 280 L1080 170 C1040 250 960 290 800 290 C640 290 560 250 520 170 Z" fill="#f4f4f2"/><path d="M520 170 C560 250 640 290 800 290 C960 290 1040 250 1080 170" fill="none" stroke="#d9d9d4" stroke-width="14"/>`),
      };
  }
};

/** A product picture of the customer's logo on a card, mug, wall sign or T-shirt. No AI: our code draws the scene and places the logo. */
export const makeMockup = async (data: Buffer, templateKey: string, colorKey: string): Promise<{ data: Buffer; width: number; height: number; mime: string }> => {
  const tpl = MOCKUP_TEMPLATES.find((t) => t.key === templateKey);
  if (!tpl) throw new ImageToolError("Choose one of the products.");
  const color = MOCKUP_COLORS.find((c) => c.key === colorKey);
  if (!color) throw new ImageToolError("Choose one of the colours.");
  await readImage(data);
  const logo = await cleanLogo(data);
  const s = scene(tpl.key, color.hex);
  const base = await sharp(Buffer.from(s.svg)).png().toBuffer();
  const out = await compositeLogo(base, logo, { wallColor: s.object, area: s.area });
  return { data: out.image, width: W, height: H, mime: "image/png" };
};
