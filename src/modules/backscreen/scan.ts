import sharp from "sharp";
import { readSiteLogoCandidates } from "../../core/intake/site.ts";

export type ScanLogo = { url: string; preview: string };
export type ScanResult = { error?: string; brandName?: string; brandColor?: string; logoFound?: boolean; logos?: ScanLogo[] };

const PREVIEW_WIDTH = 320;

/** A small picture a browser can show without another request. Pictures sharp cannot read (such as .ico files) are left out. */
const previewOf = async (body: Buffer): Promise<string | null> => {
  try {
    const png = await sharp(body).rotate().resize({ width: PREVIEW_WIDTH, height: PREVIEW_WIDTH, fit: "inside", withoutEnlargement: true }).png().toBuffer();
    return `data:image/png;base64,${png.toString("base64")}`;
  } catch {
    return null;
  }
};

/** Reads a website for a brand name, colour and logo candidates (with small previews). Shared by the signed-in scan and the public wizard scan. */
export const scanAddress = async (raw: string): Promise<ScanResult> => {
  const address = raw.trim();
  if (!address) return { error: "Type your website address first." };
  try {
    const info = await readSiteLogoCandidates(address);
    const logos: ScanLogo[] = [];
    for (const l of info.logos) {
      const preview = await previewOf(l.body);
      if (preview) logos.push({ url: l.url, preview });
    }
    return { brandName: info.brandName ?? undefined, brandColor: info.brandColor ?? undefined, logoFound: logos.length > 0, logos };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "We could not read that site." };
  }
};
