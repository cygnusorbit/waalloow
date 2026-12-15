import sharp from "sharp";
import { registerImageProvider, type BackdropRequest, type ImageProvider } from "./image-provider.ts";

/** Darken or lighten a #rrggbb colour by a factor (-1..1). */
export const shade = (hex: string, factor: number): string => {
  const n = parseInt(hex.slice(1), 16);
  const ch = (v: number) => Math.max(0, Math.min(255, Math.round(factor < 0 ? v * (1 + factor) : v + (255 - v) * factor)));
  const r = ch((n >> 16) & 255), g = ch((n >> 8) & 255), b = ch(n & 255);
  return `#${[r, g, b].map((v) => v.toString(16).padStart(2, "0")).join("")}`;
};

/**
 * Placeholder "room": a plain wall in the brand colour, a floor and a window. The logo is added later by the compositor.
 * It lets the whole product flow run without an AI key. Replace with a real provider later.
 */
export const mockProvider: ImageProvider = {
  key: "mock",
  async generateBackdrop({ brandColor, width, height }: BackdropRequest) {
    const wall = brandColor;
    const dark = shade(brandColor, -0.35);
    const light = shade(brandColor, 0.5);
    const floorY = Math.round(height * 0.72);
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  <defs><linearGradient id="w" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${light}"/><stop offset="1" stop-color="${wall}"/></linearGradient></defs>
  <rect width="${width}" height="${floorY}" fill="url(#w)"/>
  <rect y="${floorY}" width="${width}" height="${height - floorY}" fill="${dark}"/>
  <rect x="${Math.round(width * 0.68)}" y="${Math.round(height * 0.12)}" width="${Math.round(width * 0.22)}" height="${Math.round(height * 0.36)}" fill="#ffffff" opacity="0.55"/>
</svg>`;
    return sharp(Buffer.from(svg)).png().toBuffer();
  },
};

registerImageProvider(mockProvider);
