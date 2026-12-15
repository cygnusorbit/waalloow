import sharp from "sharp";

/** A smaller, tiled "SAMPLE" version that is fine to show before purchase (never the full-quality file). */
export const makeWatermarkedSample = async (png: Buffer, maxWidth = 960): Promise<Buffer> => {
  const base = sharp(png).resize({ width: maxWidth, withoutEnlargement: true });
  const { width, height } = await base.clone().toBuffer({ resolveWithObject: true }).then((r) => r.info);
  const tile = 220;
  const marks: string[] = [];
  for (let y = 0; y < height + tile; y += tile) {
    for (let x = 0; x < width + tile; x += tile) {
      marks.push(`<text x="${x}" y="${y}" transform="rotate(-25 ${x} ${y})" font-family="sans-serif" font-weight="700" font-size="34" fill="#ffffff" fill-opacity="0.45" stroke="#000000" stroke-opacity="0.25" stroke-width="1">SAMPLE</text>`);
    }
  }
  const overlay = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">${marks.join("")}</svg>`);
  return base.composite([{ input: overlay }]).jpeg({ quality: 72 }).toBuffer();
};
