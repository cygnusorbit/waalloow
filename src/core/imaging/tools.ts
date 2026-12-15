import ImageTracer from "imagetracerjs";
import sharp from "sharp";

/** The four CreativeStudio batch A tools. Our own code does all of them (no AI provider yet); see module-creativestudio.md 6a. */
export class ImageToolError extends Error {}

export const MAX_UPLOAD_BYTES = 8 * 1024 * 1024;
const MAX_INPUT_PIXELS = 40_000_000;
const MAX_OUTPUT_SIDE = 8192;
const ALLOWED = new Set(["png", "jpeg", "webp"]);
const MIME: Record<string, string> = { png: "image/png", jpeg: "image/jpeg", webp: "image/webp" };

export type ImageInfo = { format: "png" | "jpeg" | "webp"; mime: string; width: number; height: number };

/** Checks the real file type (not the name), the size and the number of pixels. */
export const readImage = async (data: Buffer): Promise<ImageInfo> => {
  if (data.length === 0) throw new ImageToolError("The file is empty.");
  if (data.length > MAX_UPLOAD_BYTES) throw new ImageToolError("The file must be smaller than 8 MB.");
  let meta;
  try {
    meta = await sharp(data, { limitInputPixels: MAX_INPUT_PIXELS }).metadata();
  } catch {
    throw new ImageToolError("We could not read that file. Use a PNG, JPG or WebP image.");
  }
  if (!meta.format || !ALLOWED.has(meta.format) || !meta.width || !meta.height) throw new ImageToolError("Use a PNG, JPG or WebP image.");
  return { format: meta.format as ImageInfo["format"], mime: MIME[meta.format]!, width: meta.width, height: meta.height };
};

/* ---------- Upscale ---------- */
export const UPSCALE_FACTORS = [2, 4] as const;

/** Resizes with a high-quality filter and a light sharpen. It does not invent detail the way an AI upscaler would. */
export const upscale = async (data: Buffer, factor: number): Promise<{ data: Buffer; width: number; height: number; mime: string }> => {
  if (!(UPSCALE_FACTORS as readonly number[]).includes(factor)) throw new ImageToolError("Choose 2x or 4x.");
  const info = await readImage(data);
  const width = info.width * factor;
  const height = info.height * factor;
  if (width > MAX_OUTPUT_SIDE || height > MAX_OUTPUT_SIDE) throw new ImageToolError(`The result would be larger than ${MAX_OUTPUT_SIDE} pixels on one side. Choose a smaller factor or a smaller image.`);
  const out = await sharp(data, { limitInputPixels: MAX_INPUT_PIXELS }).rotate().resize({ width, height, kernel: "lanczos3" }).sharpen({ sigma: 0.6 }).png().toBuffer();
  return { data: out, width, height, mime: "image/png" };
};

/* ---------- Crop ---------- */
export const CROP_RATIOS = { "1:1": [1, 1], "4:3": [4, 3], "3:4": [3, 4], "3:2": [3, 2], "16:9": [16, 9], "9:16": [9, 16] } as const;
export type CropRatio = keyof typeof CROP_RATIOS;
export const CROP_FOCUS = ["center", "top", "bottom", "left", "right"] as const;
export type CropFocus = (typeof CROP_FOCUS)[number];

/** The biggest box of this ratio that fits the image, placed by focus. Pure, so it is easy to test. */
export const cropBox = (width: number, height: number, ratio: CropRatio, focus: CropFocus): { left: number; top: number; width: number; height: number } => {
  const [rw, rh] = CROP_RATIOS[ratio];
  let w = width;
  let h = Math.round((width * rh) / rw);
  if (h > height) {
    h = height;
    w = Math.round((height * rw) / rh);
  }
  w = Math.max(1, Math.min(w, width));
  h = Math.max(1, Math.min(h, height));
  const spareX = width - w;
  const spareY = height - h;
  const left = focus === "left" ? 0 : focus === "right" ? spareX : Math.floor(spareX / 2);
  const top = focus === "top" ? 0 : focus === "bottom" ? spareY : Math.floor(spareY / 2);
  return { left, top, width: w, height: h };
};

export const crop = async (data: Buffer, opts: { ratio: string; focus: string; outputWidth?: number }): Promise<{ data: Buffer; width: number; height: number; mime: string }> => {
  if (!(opts.ratio in CROP_RATIOS)) throw new ImageToolError("Choose one of the shapes.");
  if (!(CROP_FOCUS as readonly string[]).includes(opts.focus)) throw new ImageToolError("Choose where to keep the picture.");
  const info = await readImage(data);
  const base = sharp(data, { limitInputPixels: MAX_INPUT_PIXELS }).rotate();
  const rotated = await base.clone().toBuffer({ resolveWithObject: true });
  const box = cropBox(rotated.info.width, rotated.info.height, opts.ratio as CropRatio, opts.focus as CropFocus);
  let img = sharp(rotated.data).extract(box);
  if (opts.outputWidth !== undefined) {
    if (!Number.isInteger(opts.outputWidth) || opts.outputWidth < 16 || opts.outputWidth > MAX_OUTPUT_SIDE) throw new ImageToolError(`The width must be a whole number from 16 to ${MAX_OUTPUT_SIDE}.`);
    img = img.resize({ width: opts.outputWidth });
  }
  const keepFormat = info.format === "jpeg" ? img.jpeg({ quality: 92 }) : info.format === "webp" ? img.webp({ quality: 92 }) : img.png();
  const out = await keepFormat.toBuffer({ resolveWithObject: true });
  return { data: out.data, width: out.info.width, height: out.info.height, mime: info.mime };
};

/* ---------- Remove background ---------- */
const colourDistance = (a: number[], b: number[]) => Math.sqrt((a[0]! - b[0]!) ** 2 + (a[1]! - b[1]!) ** 2 + (a[2]! - b[2]!) ** 2);
const CUTOUT_MAX_SIDE = 3000;

/**
 * Works for pictures with one plain background colour (logos, product shots on white or a flat colour).
 * It starts at the edges and removes only the colour that is connected to them, so the same colour inside the subject stays.
 * A photo with a busy background is refused with a clear message instead of giving a bad cut.
 */
export const removeFlatBackground = async (data: Buffer): Promise<{ data: Buffer; width: number; height: number; mime: string }> => {
  await readImage(data);
  const { data: raw, info } = await sharp(data, { limitInputPixels: MAX_INPUT_PIXELS })
    .rotate()
    .ensureAlpha()
    .resize({ width: CUTOUT_MAX_SIDE, height: CUTOUT_MAX_SIDE, fit: "inside", withoutEnlargement: true })
    .raw()
    .toBuffer({ resolveWithObject: true });
  const { width, height } = info;
  const at = (x: number, y: number) => {
    const i = (y * width + x) * 4;
    return [raw[i]!, raw[i + 1]!, raw[i + 2]!, raw[i + 3]!];
  };
  const corners = [at(0, 0), at(width - 1, 0), at(0, height - 1), at(width - 1, height - 1)];
  if (corners.every((c) => c[3]! < 250)) throw new ImageToolError("This picture already has a transparent background.");
  const base = [0, 1, 2].map((k) => Math.round(corners.reduce((s, c) => s + c[k]!, 0) / 4));
  if (corners.some((c) => c[3]! < 250 || colourDistance(c, base) > 24)) {
    throw new ImageToolError("We could not find one plain background colour. This tool works best on logos and product pictures with a plain white or flat-colour background.");
  }
  const TOLERANCE = 30;
  const near = (p: number) => colourDistance([raw[p * 4]!, raw[p * 4 + 1]!, raw[p * 4 + 2]!], base) <= TOLERANCE;
  const gone = new Uint8Array(width * height);
  const queue = new Int32Array(width * height);
  let head = 0;
  let tail = 0;
  const push = (p: number) => {
    if (!gone[p] && near(p)) {
      gone[p] = 1;
      queue[tail++] = p;
    }
  };
  for (let x = 0; x < width; x++) {
    push(x);
    push((height - 1) * width + x);
  }
  for (let y = 0; y < height; y++) {
    push(y * width);
    push(y * width + width - 1);
  }
  while (head < tail) {
    const p = queue[head++]!;
    const x = p % width;
    const y = (p - x) / width;
    if (x > 0) push(p - 1);
    if (x < width - 1) push(p + 1);
    if (y > 0) push(p - width);
    if (y < height - 1) push(p + width);
  }
  if (tail === 0 || tail === width * height) throw new ImageToolError("We could not separate the subject from the background on this picture.");
  const alpha = Buffer.alloc(width * height);
  for (let p = 0; p < alpha.length; p++) alpha[p] = gone[p] ? 0 : raw[p * 4 + 3]!;
  // A tiny blur on the mask softens the cut edge so it does not look jagged.
  const soft = await sharp(alpha, { raw: { width, height, channels: 1 } }).blur(0.7).extractChannel(0).raw().toBuffer();
  for (let p = 0; p < soft.length; p++) raw[p * 4 + 3] = gone[p] ? 0 : Math.round((soft[p]! * raw[p * 4 + 3]!) / 255);
  const out = await sharp(raw, { raw: { width, height, channels: 4 } }).png().toBuffer();
  return { data: out, width, height, mime: "image/png" };
};

/* ---------- Vectorize ---------- */
const TRACE_MAX_SIDE = 800;

/** Traces the picture into flat colour shapes (SVG). Best on logos, icons and simple drawings, not photos. */
export const vectorize = async (data: Buffer): Promise<{ data: Buffer; width: number; height: number; mime: string }> => {
  await readImage(data);
  const { data: raw, info } = await sharp(data, { limitInputPixels: MAX_INPUT_PIXELS })
    .rotate()
    .ensureAlpha()
    .resize({ width: TRACE_MAX_SIDE, height: TRACE_MAX_SIDE, fit: "inside", withoutEnlargement: true })
    .raw()
    .toBuffer({ resolveWithObject: true });
  const svg = ImageTracer.imagedataToSVG({ width: info.width, height: info.height, data: new Uint8ClampedArray(raw) }, { numberofcolors: 16, colorsampling: 2, ltres: 1, qtres: 1, pathomit: 8, strokewidth: 0, viewbox: true, desc: false });
  if (!svg.includes("<path")) throw new ImageToolError("We could not find any shapes to trace in this picture.");
  return { data: Buffer.from(svg, "utf8"), width: info.width, height: info.height, mime: "image/svg+xml" };
};
