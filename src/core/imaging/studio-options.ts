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

/* ---------- Brand mockup and Design poster (batch C) ---------- */
export const MOCKUP_TEMPLATES = [
  { key: "card", label: "Business card" },
  { key: "mug", label: "Coffee mug" },
  { key: "sign", label: "Wall sign" },
  { key: "shirt", label: "T-shirt" },
] as const;
export type MockupTemplate = (typeof MOCKUP_TEMPLATES)[number]["key"];
/** Fixed colours only, so no free text ever reaches the drawing code. */
export const MOCKUP_COLORS = [
  { key: "sand", label: "Sand", hex: "#e8dcc8" },
  { key: "slate", label: "Slate", hex: "#3b4252" },
  { key: "sky", label: "Sky", hex: "#cfe3f4" },
  { key: "sage", label: "Sage", hex: "#cfe0d1" },
] as const;
export type MockupColor = (typeof MOCKUP_COLORS)[number]["key"];

export const POSTER_SHAPES = { portrait: { width: 1200, height: 1800, label: "Portrait (2:3)", ai: "tall" }, square: { width: 1400, height: 1400, label: "Square", ai: "square" }, wide: { width: 1800, height: 1012, label: "Wide (16:9)", ai: "wide" } } as const;
export type PosterShape = keyof typeof POSTER_SHAPES;
export const POSTER_LAYOUTS = [
  { key: "centered", label: "Centred band" },
  { key: "bottom", label: "Text at the bottom" },
  { key: "left", label: "Text on the left" },
] as const;
export type PosterLayout = (typeof POSTER_LAYOUTS)[number]["key"];
export const POSTER_SCHEMES = [
  { key: "light-on-dark", label: "Light text on dark", text: "#ffffff", shade: "#000000", opacity: 0.5 },
  { key: "dark-on-light", label: "Dark text on light", text: "#111111", shade: "#ffffff", opacity: 0.62 },
  { key: "ocean", label: "Ocean blue", text: "#ffffff", shade: "#0b3a66", opacity: 0.58 },
  { key: "sunset", label: "Sunset red", text: "#ffffff", shade: "#9a2f0d", opacity: 0.54 },
] as const;
export type PosterScheme = (typeof POSTER_SCHEMES)[number]["key"];
export const POSTER_MAX = { headline: 60, subtitle: 100, details: 120 } as const;

/* ---------- Logo designer (batch C part 2) ---------- */
export const LOGO_MAX = { name: 40, tagline: 60, about: 200 } as const;
/** `words` goes into the icon prompt; `text` is the colour our code sets the name in. Fixed lists, so no free text reaches the drawing code. */
export const LOGO_STYLES = [
  { key: "modern", label: "Modern", words: "modern, clean geometric shapes" },
  { key: "playful", label: "Playful", words: "friendly, rounded, playful shapes" },
  { key: "classic", label: "Classic", words: "classic, balanced, traditional emblem shapes" },
  { key: "minimal", label: "Minimal", words: "very minimal, a few simple shapes" },
] as const;
export type LogoStyle = (typeof LOGO_STYLES)[number]["key"];
export const LOGO_PALETTES = [
  { key: "ocean", label: "Ocean blue", text: "#0b3a66", words: "deep blue and teal" },
  { key: "forest", label: "Forest green", text: "#1f4d2e", words: "forest green and warm yellow" },
  { key: "sunset", label: "Sunset orange", text: "#8a2f0d", words: "orange and warm red" },
  { key: "mono", label: "Black and white", text: "#111111", words: "black only" },
] as const;
export type LogoPalette = (typeof LOGO_PALETTES)[number]["key"];
export const LOGO_LAYOUTS = [
  { key: "above", label: "Icon above the name" },
  { key: "side", label: "Icon beside the name" },
  { key: "name", label: "Name only" },
] as const;
export type LogoLayout = (typeof LOGO_LAYOUTS)[number]["key"];

/* ---------- Headshots (batch C part 3) ---------- */
export const HEADSHOT_LOOKS = [
  { key: "office", label: "Office grey", words: "a soft neutral grey office background, gently blurred" },
  { key: "studio", label: "Studio white", words: "a clean bright white studio background with soft even light" },
  { key: "outdoor", label: "Outdoor blur", words: "a softly blurred outdoor background with natural daylight" },
  { key: "dark", label: "Dark studio", words: "a dark charcoal studio background with soft side light" },
] as const;
export type HeadshotLook = (typeof HEADSHOT_LOOKS)[number]["key"];
export const HEADSHOT_CLOTHING = [
  { key: "suit", label: "Business suit", words: "wearing a smart business suit" },
  { key: "casual", label: "Smart casual", words: "wearing smart casual clothes" },
  { key: "keep", label: "Keep my clothes", words: "keeping the clothes exactly as they are" },
] as const;
export type HeadshotClothing = (typeof HEADSHOT_CLOTHING)[number]["key"];
export const HEADSHOT_SIZE = { width: 1200, height: 1500 } as const;
