/**
 * AI image provider adapter. Modules call this interface only; a real provider (chosen after the
 * cost test in the plan) is registered next to the mock one. Output is always a PNG buffer.
 */
export type BackdropRequest = {
  brandName: string;
  brandColor: string; // #rrggbb
  style: string;
  width: number;
  height: number;
};

export type ImageProvider = {
  key: string;
  generateBackdrop(req: BackdropRequest): Promise<Buffer>;
};

const registry = new Map<string, ImageProvider>();

export const registerImageProvider = (p: ImageProvider) => {
  registry.set(p.key, p);
};

/** Keys of the providers this server has. */
export const listImageProviders = (): string[] => [...registry.keys()].sort();

export const getImageProvider = (key = process.env.AI_IMAGE_PROVIDER ?? "mock"): ImageProvider => {
  const p = registry.get(key);
  if (!p) throw new Error(`No image provider registered as "${key}"`);
  return p;
};
