import sharp from "sharp";
import { EXPAND_RATIOS, GENERATE_SIZES, MAX_PROMPT_CHARS, RESTYLES, type ExpandRatio, type GenerateSize } from "./studio-options.ts";
import { ImageToolError, readImage } from "./tools.ts";

export { EXPAND_RATIOS, GENERATE_SIZES, MAX_PROMPT_CHARS, RESTYLES };
export type { ExpandRatio, GenerateSize };

/**
 * The code half of the CreativeStudio batch B tools (module-creativestudio.md 6a): prompts are cleaned, pictures are prepared and
 * sized, the canvas for Expand image is built, and the original pixels are put back after the AI has filled the new area.
 * The AI provider does only the creative part.
 */
const MAX_INPUT_PIXELS = 40_000_000;
/** What is sent to a provider is never larger than this on the long side (keeps cost and time down). */
export const AI_INPUT_SIDE = 1536;
const MAX_CANVAS_SIDE = 2048;

/** One short line of plain text. Empty text is an error. */
export const cleanPrompt = (raw: string, what = "Describe what you want"): string => {
  const t = raw.replace(/[\r\n\t]+/g, " ").replace(/\s+/g, " ").trim();
  if (!t) throw new ImageToolError(`${what} first.`);
  if (t.length > MAX_PROMPT_CHARS) throw new ImageToolError(`Keep it under ${MAX_PROMPT_CHARS} characters.`);
  return t;
};


export const generateSize = (key: string): { width: number; height: number } => {
  if (!(key in GENERATE_SIZES)) throw new ImageToolError("Choose one of the sizes.");
  const [width, height] = GENERATE_SIZES[key as GenerateSize];
  return { width, height };
};


export const restylePrompt = (styleKey: string): string => {
  const s = RESTYLES.find((r) => r.key === styleKey);
  if (!s) throw new ImageToolError("Choose one of the styles.");
  return `Restyle this picture as a ${s.label.toLowerCase()}. Keep the same subjects, layout and composition.`;
};

export const editPrompt = (instruction: string): string => `${cleanPrompt(instruction, "Describe the change")} Keep everything else in the picture the same.`;

/** The picture as a PNG, upright, no larger than AI_INPUT_SIDE on the long side. Also checks it is a real image. */
export const prepareForAi = async (data: Buffer): Promise<{ data: Buffer; width: number; height: number }> => {
  await readImage(data);
  const out = await sharp(data, { limitInputPixels: MAX_INPUT_PIXELS }).rotate().resize({ width: AI_INPUT_SIDE, height: AI_INPUT_SIDE, fit: "inside", withoutEnlargement: true }).png().toBuffer({ resolveWithObject: true });
  return { data: out.data, width: out.info.width, height: out.info.height };
};

/** What a provider returns is checked and saved as a PNG of exactly the size the tool needs. */
export const finishAiResult = async (data: Buffer, width: number, height: number): Promise<{ data: Buffer; width: number; height: number; mime: string }> => {
  try {
    const out = await sharp(data, { limitInputPixels: MAX_INPUT_PIXELS }).resize(width, height, { fit: "cover" }).png().toBuffer();
    return { data: out, width, height, mime: "image/png" };
  } catch {
    throw new ImageToolError("The AI service sent back something that is not a picture. Please try again.");
  }
};

/* ---------- Expand image ---------- */

/** The smallest canvas of this shape that holds the picture, with the picture centred. Pure, so it is easy to test. */
export const expandBox = (width: number, height: number, ratio: ExpandRatio): { canvasWidth: number; canvasHeight: number; left: number; top: number } => {
  const [rw, rh] = EXPAND_RATIOS[ratio];
  let canvasWidth = width;
  let canvasHeight = Math.round((width * rh) / rw);
  if (canvasHeight < height) {
    canvasHeight = height;
    canvasWidth = Math.round((height * rw) / rh);
  }
  return { canvasWidth, canvasHeight, left: Math.floor((canvasWidth - width) / 2), top: Math.floor((canvasHeight - height) / 2) };
};

export type ExpandPlan = { original: Buffer; origWidth: number; origHeight: number; canvas: Buffer; canvasWidth: number; canvasHeight: number; left: number; top: number };

/** Builds the bigger canvas: the picture in the middle, the new edges filled with a blurred stretch of the picture. The AI then paints over the new edges. */
export const planExpand = async (data: Buffer, ratio: string): Promise<ExpandPlan> => {
  if (!(ratio in EXPAND_RATIOS)) throw new ImageToolError("Choose one of the shapes.");
  const prepared = await prepareForAi(data);
  let { width: w, height: h } = prepared;
  let box = expandBox(w, h, ratio as ExpandRatio);
  if (box.canvasWidth === w && box.canvasHeight === h) throw new ImageToolError("The picture already has that shape. Choose another shape.");
  const side = Math.max(box.canvasWidth, box.canvasHeight);
  let original = prepared.data;
  if (side > MAX_CANVAS_SIDE) {
    const k = MAX_CANVAS_SIDE / side;
    w = Math.max(1, Math.round(w * k));
    h = Math.max(1, Math.round(h * k));
    original = await sharp(original).resize(w, h).png().toBuffer();
    box = expandBox(w, h, ratio as ExpandRatio);
  }
  const fill = await sharp(original).resize(box.canvasWidth, box.canvasHeight, { fit: "cover" }).blur(24).png().toBuffer();
  const canvas = await sharp(fill).composite([{ input: original, left: box.left, top: box.top }]).png().toBuffer();
  return { original, origWidth: w, origHeight: h, canvas, ...box };
};

/** Puts the exact original pixels back in the middle of what the AI painted, so only the new edges are the AI's. */
export const finishExpand = async (plan: ExpandPlan, painted: Buffer): Promise<{ data: Buffer; width: number; height: number; mime: string }> => {
  const base = await finishAiResult(painted, plan.canvasWidth, plan.canvasHeight);
  const out = await sharp(base.data).composite([{ input: plan.original, left: plan.left, top: plan.top }]).png().toBuffer();
  return { data: out, width: plan.canvasWidth, height: plan.canvasHeight, mime: "image/png" };
};

/* ---------- Enhance ---------- */
/** Light, repeatable clean-up with our own code: removes a little noise, evens out the tones, sharpens, lifts colour slightly. */
export const enhance = async (data: Buffer): Promise<{ data: Buffer; width: number; height: number; mime: string }> => {
  await readImage(data);
  const out = await sharp(data, { limitInputPixels: MAX_INPUT_PIXELS }).rotate().median(3).normalise({ lower: 1, upper: 99 }).sharpen({ sigma: 0.8 }).modulate({ saturation: 1.08 }).png().toBuffer({ resolveWithObject: true });
  return { data: out.data, width: out.info.width, height: out.info.height, mime: "image/png" };
};
