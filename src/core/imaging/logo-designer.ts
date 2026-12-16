import { readFile } from "node:fs/promises";
import path from "node:path";
import ImageTracer from "imagetracerjs";
import * as opentypeModule from "opentype.js";
import type { Font } from "opentype.js";
import sharp from "sharp";
import { LOGO_LAYOUTS, LOGO_MAX, LOGO_PALETTES, LOGO_STYLES, type LogoLayout, type LogoPalette, type LogoStyle } from "./studio-options.ts";
import { ImageToolError } from "./tools.ts";

export { LOGO_LAYOUTS, LOGO_MAX, LOGO_PALETTES, LOGO_STYLES };
export type { LogoLayout, LogoPalette, LogoStyle };

/**
 * The code half of Logo designer (module-creativestudio.md 6a): the AI draws only the icon; our code cuts it out, traces it into a clean SVG
 * and sets the name and tagline as real letter outlines from the bundled Inter font (assets/fonts, SIL OFL 1.1). Because the letters are
 * outlines, the SVG looks the same everywhere and the name is spelled exactly as typed. Nothing the customer typed is put into the SVG as text.
 */
/** opentype.js ships both a CommonJS and an ES build; Node picks the first and the bundler the second, so accept either shape. */
const parseFont: (b: ArrayBuffer) => Font = opentypeModule.parse ?? (opentypeModule as unknown as { default: { parse: (b: ArrayBuffer) => Font } }).default.parse;
const FONT_DIR = () => path.join(process.cwd(), "assets", "fonts");
const FONT_FILES = { bold: "Inter-Bold-subset.otf", regular: "Inter-Regular-subset.otf" } as const;
const fonts = new Map<string, Promise<Font>>();
const loadFont = (kind: keyof typeof FONT_FILES): Promise<Font> => {
  let f = fonts.get(kind);
  if (!f) {
    f = readFile(path.join(FONT_DIR(), FONT_FILES[kind])).then(
      (b) => parseFont(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer),
      () => {
        fonts.delete(kind);
        throw new ImageToolError("The logo font is missing on this server. Please tell the site owner.");
      },
    );
    fonts.set(kind, f);
  }
  return f;
};

/** The letters the bundled font has (Latin letters, digits and common punctuation). */
const SUPPORTED = /^[ -~ -ſ‐-‧€™]+$/;

const oneLine = (raw: string | undefined, max: number, what: string, required: boolean): string => {
  const t = (raw ?? "").replace(/[\r\n\t]+/g, " ").replace(/\s+/g, " ").trim();
  if (!t && required) throw new ImageToolError(`Type the ${what} first.`);
  if (t.length > max) throw new ImageToolError(`Keep the ${what} under ${max} characters.`);
  if (t && !SUPPORTED.test(t)) throw new ImageToolError(`The ${what} can use Latin letters, numbers and common punctuation only.`);
  return t;
};

export type LogoText = { name: string; tagline: string; about: string };
export const logoText = (o: { name?: string; tagline?: string; about?: string }): LogoText => ({
  name: oneLine(o.name, LOGO_MAX.name, "brand name", true),
  tagline: oneLine(o.tagline, LOGO_MAX.tagline, "tagline", false),
  about: oneLine(o.about, LOGO_MAX.about, "description", false),
});

const pick = <T extends { key: string }>(list: readonly T[], key: string, what: string): T => {
  const f = list.find((x) => x.key === key);
  if (!f) throw new ImageToolError(`Choose one of the ${what}.`);
  return f;
};
export const logoChoices = (o: { style?: string; palette?: string; layout?: string }) => ({
  style: pick(LOGO_STYLES, o.style ?? "", "styles"),
  palette: pick(LOGO_PALETTES, o.palette ?? "", "colours"),
  layout: pick(LOGO_LAYOUTS, o.layout ?? "", "layouts"),
});

/** The prompt for the icon. The brand name is left out on purpose: it adds no picture and invites the AI to draw letters. */
export const logoIconPrompt = (about: string, style: { words: string }, palette: { words: string }): string =>
  `A simple, flat, vector-style logo icon for ${about || "a small business"}. ${style.words}. Colours: ${palette.words}. One single centred symbol on a plain white background, solid flat colours, no gradients, no shadows, no text, no letters, no words.`;

/* ---------- icon: cut out and trace ---------- */
const ICON_SIDE = 640;
const dist = (a: number[], b: number[]) => Math.sqrt((a[0]! - b[0]!) ** 2 + (a[1]! - b[1]!) ** 2 + (a[2]! - b[2]!) ** 2);

/** The inner shapes of a traced icon and its size. The plain background is removed, so only the symbol is left. */
export const traceIcon = async (picture: Buffer): Promise<{ shapes: string; width: number; height: number }> => {
  let raw: Buffer;
  try {
    raw = await sharp(picture, { limitInputPixels: 40_000_000 }).rotate().flatten({ background: "#ffffff" }).resize(ICON_SIDE, ICON_SIDE, { fit: "cover" }).removeAlpha().raw().toBuffer();
  } catch {
    throw new ImageToolError("We could not read the icon the image service made. Nothing was charged. Please try again.");
  }
  const px = (x: number, y: number) => [raw[(y * ICON_SIDE + x) * 3]!, raw[(y * ICON_SIDE + x) * 3 + 1]!, raw[(y * ICON_SIDE + x) * 3 + 2]!];
  const last = ICON_SIDE - 1;
  const corners = [px(0, 0), px(last, 0), px(0, last), px(last, last)];
  const bg = [0, 1, 2].map((k) => Math.round(corners.reduce((s, c) => s + c[k]!, 0) / 4));
  const unclean = new ImageToolError("The icon did not come out clean this time. Nothing was charged. Please try again.");
  if (corners.some((c) => dist(c, bg) > 30)) throw unclean;
  let x1 = ICON_SIDE, y1 = ICON_SIDE, x2 = -1, y2 = -1, ink = 0;
  for (let y = 0; y < ICON_SIDE; y++)
    for (let x = 0; x < ICON_SIDE; x++) {
      if (dist(px(x, y), bg) > 48) {
        ink++;
        if (x < x1) x1 = x;
        if (x > x2) x2 = x;
        if (y < y1) y1 = y;
        if (y > y2) y2 = y;
      }
    }
  const share = ink / (ICON_SIDE * ICON_SIDE);
  if (x2 < 0 || share < 0.01 || share > 0.8) throw unclean;
  const pad = Math.round(ICON_SIDE * 0.02);
  const left = Math.max(0, x1 - pad), top = Math.max(0, y1 - pad);
  const width = Math.min(ICON_SIDE, x2 + pad + 1) - left, height = Math.min(ICON_SIDE, y2 + pad + 1) - top;
  const cropped = await sharp(raw, { raw: { width: ICON_SIDE, height: ICON_SIDE, channels: 3 } }).extract({ left, top, width, height }).ensureAlpha().raw().toBuffer();
  const svg = ImageTracer.imagedataToSVG({ width, height, data: new Uint8ClampedArray(cropped) }, { numberofcolors: 6, colorsampling: 2, ltres: 1, qtres: 1, pathomit: 12, strokewidth: 0, viewbox: true, desc: false });
  const paths = [...svg.matchAll(/<path\b[^>]*?\bfill="rgb\((\d+),(\d+),(\d+)\)"[^>]*?\/>/g)].filter((m) => dist([Number(m[1]), Number(m[2]), Number(m[3])], bg) > 40).map((m) => m[0]);
  if (paths.length === 0) throw unclean;
  return { shapes: paths.join(""), width, height };
};

/* ---------- name and layout ---------- */

const setText = (font: Font, text: string, size: number): { w: number; h: number; at: (x: number, y: number) => string } => {
  const bb = font.getPath(text, 0, 0, size).getBoundingBox();
  return { w: bb.x2 - bb.x1, h: bb.y2 - bb.y1, at: (x, y) => font.getPath(text, x - bb.x1, y - bb.y1, size).toPathData(1) };
};

const PAD = 90;
const GAP = 56;
const MAX_TEXT_WIDTH = 1100;
const ICON_BOX = 440;
const NAME_SIZE = 160;
const TAGLINE_SIZE = 56;

/** Our code sets the words as outlines. `icon` is null for the Name only layout. */
export const composeLogo = async (opts: { text: LogoText; layout: string; palette: string; icon: { shapes: string; width: number; height: number } | null }): Promise<{ svg: string; width: number; height: number }> => {
  const { layout, palette } = logoChoices({ style: LOGO_STYLES[0].key, palette: opts.palette, layout: opts.layout });
  const bold = await loadFont("bold");
  const regular = await loadFont("regular");
  const fit = (font: Font, text: string, size: number) => {
    const w = setText(font, text, size).w;
    return w > MAX_TEXT_WIDTH ? Math.max(24, (size * MAX_TEXT_WIDTH) / w) : size;
  };
  const name = setText(bold, opts.text.name, fit(bold, opts.text.name, NAME_SIZE));
  const tag = opts.text.tagline ? setText(regular, opts.text.tagline, Math.min(fit(regular, opts.text.tagline, TAGLINE_SIZE), name.h * 0.42 + 20)) : null;
  const color = palette.text;
  const icon = layout.key === "name" ? null : opts.icon;
  const iconScale = icon ? ICON_BOX / Math.max(icon.width, icon.height) : 0;
  const iw = icon ? icon.width * iconScale : 0, ih = icon ? icon.height * iconScale : 0;
  const textW = Math.max(name.w, tag?.w ?? 0);
  const textH = name.h + (tag ? GAP * 0.6 + tag.h : 0);
  const pieces: string[] = [];
  let W: number, H: number;
  const drawText = (left: number, top: number, boxW: number, align: "centre" | "left") => {
    const nx = align === "centre" ? left + (boxW - name.w) / 2 : left;
    pieces.push(`<path d="${name.at(nx, top)}" fill="${color}"/>`);
    if (tag) {
      const tx = align === "centre" ? left + (boxW - tag.w) / 2 : left;
      pieces.push(`<path d="${tag.at(tx, top + name.h + GAP * 0.6)}" fill="${color}" fill-opacity="0.78"/>`);
    }
  };
  const drawIcon = (left: number, top: number) => pieces.push(`<g transform="translate(${left.toFixed(1)} ${top.toFixed(1)}) scale(${iconScale.toFixed(5)})">${icon!.shapes}</g>`);
  if (!icon) {
    W = textW + PAD * 2;
    H = textH + PAD * 2;
    drawText(PAD, PAD, textW, "centre");
  } else if (layout.key === "above") {
    W = Math.max(textW, iw) + PAD * 2;
    H = PAD + ih + GAP + textH + PAD;
    drawIcon((W - iw) / 2, PAD);
    drawText(PAD, PAD + ih + GAP, W - PAD * 2, "centre");
  } else {
    W = PAD + iw + GAP + textW + PAD;
    H = Math.max(ih, textH) + PAD * 2;
    drawIcon(PAD, (H - ih) / 2);
    drawText(PAD + iw + GAP, (H - textH) / 2, textW, "left");
  }
  W = Math.round(W);
  H = Math.round(H);
  return { svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${pieces.join("")}</svg>`, width: W, height: H };
};

/** A transparent PNG about 1600 px wide and the SVG it came from. `iconPicture` is the AI's picture; it is not needed for the Name only layout. */
export const makeLogo = async (iconPicture: Buffer | null, opts: { text: LogoText; layout: string; palette: string }): Promise<{ data: Buffer; width: number; height: number; mime: string; svg: { data: Buffer; width: number; height: number; mime: string } }> => {
  const icon = opts.layout === "name" || !iconPicture ? null : await traceIcon(iconPicture);
  const { svg, width, height } = await composeLogo({ ...opts, icon });
  const png = await sharp(Buffer.from(svg), { density: Math.min(600, Math.max(72, Math.round((72 * 1600) / width))) }).resize({ width: 1600 }).png().toBuffer({ resolveWithObject: true });
  return { data: png.data, width: png.info.width, height: png.info.height, mime: "image/png", svg: { data: Buffer.from(svg, "utf8"), width, height, mime: "image/svg+xml" } };
};
