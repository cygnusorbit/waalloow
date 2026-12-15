import sharp from "sharp";

export const EXPORT_WIDTH = 1920;
export const EXPORT_HEIGHT = 1080;

/** The paid download: exactly 1920x1080, high-quality JPG. `mirror` flips it so wall text reads correctly when a video app mirrors your camera. */
export const toExportJpeg = async (image: Buffer, opts: { mirror?: boolean } = {}): Promise<Buffer> => {
  let p = sharp(image).resize(EXPORT_WIDTH, EXPORT_HEIGHT, { fit: "cover" });
  if (opts.mirror) p = p.flop();
  return p.jpeg({ quality: 92, chromaSubsampling: "4:4:4", mozjpeg: true }).toBuffer();
};
