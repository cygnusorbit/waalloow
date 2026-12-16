import { access } from "node:fs/promises";
import path from "node:path";
import sharp, { type OverlayOptions } from "sharp";
import { POSTER_LAYOUTS, POSTER_MAX, POSTER_SCHEMES, POSTER_SHAPES, type PosterLayout, type PosterScheme, type PosterShape } from "./studio-options.ts";
import { ImageToolError } from "./tools.ts";

export { POSTER_LAYOUTS, POSTER_MAX, POSTER_SCHEMES, POSTER_SHAPES };
export type { PosterLayout, PosterScheme, PosterShape };

/**
 * The code half of Design poster (module-creativestudio.md 6a): the AI (or the customer's own picture) supplies the background,
 * our code sets the text, so every word is spelled exactly as typed. The font file is bundled (assets/fonts, Inter, SIL OFL 1.1)
 * so the text looks the same on any server and no system font is needed.
 */
const FONT_DIR = () => path.join(process.cwd(), "assets", "fonts");
const FONTS = { bold: "Inter-Bold-subset.otf", regular: "Inter-Regular-subset.otf" } as const;

const esc = (s: string) => s.replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c] as string);

const oneLine = (raw: string | undefined, max: number, label: string, required: boolean): string => {
  const t = (raw ?? "").replace(/[\r\n\t]+/g, " ").replace(/\s+/g, " ").trim();
  if (!t && required) throw new ImageToolError(`${label} first.`);
  if (t.length > max) throw new ImageToolError(`Keep the ${label.toLowerCase().replace(/^type the /, "")} under ${max} characters.`);
  return t;
};

export type PosterText = { headline: string; subtitle: string; details: string };

/** Cleans the three text boxes. Only the headline is required. */
export const posterText = (o: { headline?: string; subtitle?: string; details?: string }): PosterText => ({
  headline: oneLine(o.headline, POSTER_MAX.headline, "Type the headline", true),
  subtitle: oneLine(o.subtitle, POSTER_MAX.subtitle, "Type the subtitle", false),
  details: oneLine(o.details, POSTER_MAX.details, "Type the details", false),
});

type Line = { img: Buffer; width: number; height: number };

const renderLine = async (text: string, bold: boolean, size: number, color: string, width: number, align: "left" | "centre"): Promise<Line> => {
  const fontfile = path.join(FONT_DIR(), bold ? FONTS.bold : FONTS.regular);
  const out = await sharp({ text: { text: `<span foreground="${color}">${esc(text)}</span>`, font: `Inter${bold ? " Bold" : ""} ${Math.max(10, Math.round(size))}`, fontfile, width: Math.round(width), align, wrap: "word-char", rgba: true } })
    .png()
    .toBuffer({ resolveWithObject: true });
  return { img: out.data, width: out.info.width, height: out.info.height };
};

const pick = <T extends { key: string }>(list: readonly T[], key: string, what: string): T => {
  const f = list.find((x) => x.key === key);
  if (!f) throw new ImageToolError(`Choose one of the ${what}.`);
  return f;
};

export const posterShape = (key: string): { width: number; height: number; ai: "tall" | "square" | "wide" } => {
  if (!(key in POSTER_SHAPES)) throw new ImageToolError("Choose one of the shapes.");
  const s = POSTER_SHAPES[key as PosterShape];
  return { width: s.width, height: s.height, ai: s.ai };
};

/** Lays the text over the background. `background` can be any picture; it is cropped to fill the poster. */
export const makePoster = async (background: Buffer, opts: { shape: string; layout: string; scheme: string; text: PosterText }): Promise<{ data: Buffer; width: number; height: number; mime: string }> => {
  const { width: W, height: H } = posterShape(opts.shape);
  const layout = pick(POSTER_LAYOUTS, opts.layout, "layouts").key;
  const scheme = pick(POSTER_SCHEMES, opts.scheme, "colours");
  try {
    await access(path.join(FONT_DIR(), FONTS.bold));
    await access(path.join(FONT_DIR(), FONTS.regular));
  } catch {
    throw new ImageToolError("The poster font is missing on this server. Please tell the site owner.");
  }
  const bg = await sharp(background, { limitInputPixels: 40_000_000 }).rotate().resize(W, H, { fit: "cover" }).png().toBuffer().catch(() => {
    throw new ImageToolError("We could not read the background picture.");
  });

  const left = layout === "left";
  const blockW = Math.round(left ? W * 0.42 : layout === "bottom" ? W * 0.84 : W * 0.8);
  const align = left ? "left" : "centre";
  const maxH = (layout === "bottom" ? 0.5 : 0.6) * H;
  let size = Math.min(W, H) * 0.09;
  let lines: { line: Line; gap: number }[] = [];
  let total = 0;
  for (let attempt = 0; attempt < 12; attempt++) {
    const gap = size * 0.28;
    lines = [{ line: await renderLine(opts.text.headline, true, size, scheme.text, blockW, align), gap: 0 }];
    if (opts.text.subtitle) lines.push({ line: await renderLine(opts.text.subtitle, false, size * 0.42, scheme.text, blockW, align), gap });
    if (opts.text.details) lines.push({ line: await renderLine(opts.text.details, false, size * 0.3, scheme.text, blockW, align), gap });
    total = lines.reduce((n, l) => n + l.line.height + l.gap, 0);
    if (total <= maxH) break;
    size *= Math.max(0.5, (maxH / total) * 0.92);
  }
  if (total > H * 0.9) throw new ImageToolError("The text is too long for this poster. Please shorten it.");

  const margin = Math.round(W * 0.07);
  const top = Math.round(layout === "bottom" ? H - margin - total : (H - total) / 2);
  const pad = Math.round(size * 0.6);
  const shade = `fill="${scheme.shade}"`;
  let overlay: string;
  if (layout === "centered") overlay = `<rect x="0" y="${Math.max(0, top - pad)}" width="${W}" height="${Math.min(H, total + pad * 2)}" ${shade} fill-opacity="${scheme.opacity}"/>`;
  else if (layout === "left") overlay = `<rect x="0" y="0" width="${blockW + margin * 2}" height="${H}" ${shade} fill-opacity="${scheme.opacity}"/>`;
  else {
    const y0 = Math.max(0, top - Math.round(H * 0.2));
    overlay = `<defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${scheme.shade}" stop-opacity="0"/><stop offset="0.55" stop-color="${scheme.shade}" stop-opacity="${scheme.opacity}"/><stop offset="1" stop-color="${scheme.shade}" stop-opacity="${Math.min(0.9, scheme.opacity + 0.2)}"/></linearGradient></defs><rect x="0" y="${y0}" width="${W}" height="${H - y0}" fill="url(#g)"/>`;
  }
  const layers: OverlayOptions[] = [{ input: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">${overlay}</svg>`), left: 0, top: 0 }];
  let y = top;
  for (const { line, gap } of lines) {
    y += gap;
    layers.push({ input: line.img, left: left ? margin : Math.round((W - line.width) / 2), top: Math.round(y) });
    y += line.height;
  }
  return { data: await sharp(bg).composite(layers).png().toBuffer(), width: W, height: H, mime: "image/png" };
};
