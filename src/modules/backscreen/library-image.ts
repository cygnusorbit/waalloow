import sharp, { type Metadata } from "sharp";
import { BackdropError } from "./library-input.ts";

/** Server actions accept 4 MB in all (next.config.ts), so a picture must stay under this to leave room for the form. */
export const MAX_BACKDROP_BYTES = 3_500_000;
export const MIN_BACKDROP_SIZE = { width: 960, height: 540 };
export const ROOM_SIZE = { width: 1920, height: 1080 };
export const THUMB_SIZE = { width: 640, height: 360 };
const FORMATS = new Set(["png", "jpeg", "webp"]);

/**
 * Checks the real file type and size, then makes the two stored pictures: the room at 1920 x 1080 (the picture is
 * cropped to 16:9 from the middle) and a small preview. Both are JPEG, so the file type never depends on the upload.
 */
export const prepareBackdropImage = async (data: Buffer): Promise<{ room: Buffer; thumb: Buffer }> => {
  if (data.length === 0) throw new BackdropError("Choose a picture first.");
  if (data.length > MAX_BACKDROP_BYTES) throw new BackdropError("The picture must be smaller than 3.5 MB.");
  let meta: Metadata;
  try {
    meta = await sharp(data).metadata();
  } catch {
    throw new BackdropError("We could not read that picture. Use a PNG, JPG or WebP file.");
  }
  if (!meta.format || !FORMATS.has(meta.format)) throw new BackdropError("Use a PNG, JPG or WebP picture.");
  const turned = (meta.orientation ?? 1) >= 5; // a phone photo can be stored on its side
  const width = (turned ? meta.height : meta.width) ?? 0;
  const height = (turned ? meta.width : meta.height) ?? 0;
  if (width < MIN_BACKDROP_SIZE.width || height < MIN_BACKDROP_SIZE.height) throw new BackdropError(`The picture must be at least ${MIN_BACKDROP_SIZE.width} x ${MIN_BACKDROP_SIZE.height} pixels.`);
  const room = await sharp(data).rotate().flatten({ background: "#ffffff" }).resize(ROOM_SIZE.width, ROOM_SIZE.height, { fit: "cover" }).jpeg({ quality: 90 }).toBuffer();
  const thumb = await sharp(room).resize(THUMB_SIZE.width, THUMB_SIZE.height).jpeg({ quality: 80 }).toBuffer();
  return { room, thumb };
};
