/** Choices shown in the CreativeStudio forms. No image code here, so client components can import it. */
export const MAX_PROMPT_CHARS = 500;

export const GENERATE_SIZES = { square: [1024, 1024], wide: [1344, 768], tall: [768, 1344] } as const;
export type GenerateSize = keyof typeof GENERATE_SIZES;
export const GENERATE_SIZE_LABELS: Record<GenerateSize, string> = { square: "Square", wide: "Wide (16:9)", tall: "Tall (9:16)" };

export const RESTYLES = [
  { key: "watercolor", label: "Watercolor painting" },
  { key: "pencil", label: "Pencil sketch" },
  { key: "oil", label: "Oil painting" },
  { key: "flat", label: "Flat illustration" },
  { key: "neon", label: "Neon night" },
  { key: "film", label: "Vintage film photo" },
] as const;

export const EXPAND_RATIOS = { "1:1": [1, 1], "4:3": [4, 3], "3:4": [3, 4], "16:9": [16, 9], "9:16": [9, 16] } as const;
export type ExpandRatio = keyof typeof EXPAND_RATIOS;
