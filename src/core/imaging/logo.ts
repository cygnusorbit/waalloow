import sharp from "sharp";

export const MAX_LOGO_BYTES = 2 * 1024 * 1024;
const ALLOWED = new Set(["png", "jpeg", "webp"]);

export class LogoError extends Error {}

/** Checks the real file type (not the name) and size. Only png, jpeg and webp are accepted. */
export const validateLogoFile = async (data: Buffer): Promise<void> => {
  if (data.length === 0) throw new LogoError("The logo file is empty.");
  if (data.length > MAX_LOGO_BYTES) throw new LogoError("The logo must be smaller than 2 MB.");
  let format: string | undefined;
  try {
    format = (await sharp(data).metadata()).format;
  } catch {
    throw new LogoError("We could not read that logo. Use a PNG, JPG or WebP file.");
  }
  if (!format || !ALLOWED.has(format)) throw new LogoError("Use a PNG, JPG or WebP logo.");
};

const dist = (a: number[], b: number[]) => Math.sqrt((a[0]! - b[0]!) ** 2 + (a[1]! - b[1]!) ** 2 + (a[2]! - b[2]!) ** 2);

/**
 * Cleans an uploaded logo: if it has no transparency and its four corners share one colour, that colour
 * is treated as the background and made transparent (soft edge). Then the empty border is trimmed.
 */
export const cleanLogo = async (data: Buffer): Promise<Buffer> => {
  const { data: raw, info } = await sharp(data).rotate().ensureAlpha().resize({ width: 1200, height: 1200, fit: "inside", withoutEnlargement: true }).raw().toBuffer({ resolveWithObject: true });
  const { width, height } = info;
  const px = (x: number, y: number) => {
    const i = (y * width + x) * 4;
    return [raw[i]!, raw[i + 1]!, raw[i + 2]!, raw[i + 3]!];
  };
  const corners = [px(0, 0), px(width - 1, 0), px(0, height - 1), px(width - 1, height - 1)];
  const hasAlpha = corners.some((c) => c[3]! < 250);
  if (!hasAlpha) {
    const base = [0, 1, 2].map((k) => Math.round(corners.reduce((s, c) => s + c[k]!, 0) / 4));
    if (corners.every((c) => dist(c, base) < 24)) {
      for (let i = 0; i < raw.length; i += 4) {
        const d = dist([raw[i]!, raw[i + 1]!, raw[i + 2]!], base);
        const a = d < 28 ? 0 : d > 70 ? 255 : Math.round(((d - 28) / 42) * 255);
        raw[i + 3] = Math.min(raw[i + 3]!, a);
      }
    }
  }
  const cleaned = await sharp(raw, { raw: { width, height, channels: 4 } }).png().toBuffer();
  try {
    return await sharp(cleaned).trim({ threshold: 10 }).png().toBuffer();
  } catch {
    return cleaned; // fully transparent or uniform image: nothing to trim
  }
};

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" })[c] as string);

/** Used when the customer gives no logo: the brand name as a clean white wordmark. */
export const makeWordmark = async (brandName: string): Promise<Buffer> => {
  const text = brandName.slice(0, 40);
  const size = 160;
  const width = Math.max(400, Math.round(text.length * size * 0.62) + 40);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${size + 60}"><text x="20" y="${size}" font-family="sans-serif" font-weight="700" font-size="${size}" fill="#ffffff">${esc(text)}</text></svg>`;
  return sharp(Buffer.from(svg)).png().trim({ threshold: 5 }).png().toBuffer();
};

/** Relative luminance 0..1 of a #rrggbb colour. */
export const luminance = (hex: string): number => {
  const n = parseInt(hex.slice(1), 16);
  const f = (v: number) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * f((n >> 16) & 255) + 0.7152 * f((n >> 8) & 255) + 0.0722 * f(n & 255);
};

export const contrastRatio = (l1: number, l2: number) => (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);

/** Average luminance of the visible pixels of a logo. */
export const logoLuminance = async (png: Buffer): Promise<number> => {
  const { data } = await sharp(png).ensureAlpha().resize({ width: 64, height: 64, fit: "inside" }).raw().toBuffer({ resolveWithObject: true });
  let sum = 0, n = 0;
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3]! < 40) continue;
    const hex = `#${[data[i]!, data[i + 1]!, data[i + 2]!].map((v) => v.toString(16).padStart(2, "0")).join("")}`;
    sum += luminance(hex);
    n++;
  }
  return n === 0 ? 0.5 : sum / n;
};

/** Legibility score 0..100 for a logo on a wall colour; below ~45 the compositor adds a backing plate. */
export const legibilityScore = (logoLum: number, wallHex: string): number => {
  const ratio = contrastRatio(logoLum, luminance(wallHex));
  return Math.max(0, Math.min(100, Math.round(((ratio - 1) / 6) * 100)));
};
