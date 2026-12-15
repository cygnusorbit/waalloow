import { readSite } from "../../core/intake/site.ts";

export type ScanResult = { error?: string; brandName?: string; brandColor?: string; logoFound?: boolean };

/** Reads a website for a brand name, colour and logo. Shared by the signed-in scan and the public wizard scan. */
export const scanAddress = async (raw: string): Promise<ScanResult> => {
  const address = raw.trim();
  if (!address) return { error: "Type your website address first." };
  try {
    const info = await readSite(address);
    return { brandName: info.brandName ?? undefined, brandColor: info.brandColor ?? undefined, logoFound: !!info.logo };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "We could not read that site." };
  }
};
