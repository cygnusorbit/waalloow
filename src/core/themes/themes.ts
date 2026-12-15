export type Theme = { key: string; name: string; accent: string; surface: string; pageBg: string; radius: number };

/** The built-in looks. A customer-facing area is dressed by one of these, optionally with a custom accent colour. */
export const THEMES: Theme[] = [
  { key: "classic", name: "Classic", accent: "#171717", surface: "#fafafa", pageBg: "#ffffff", radius: 6 },
  { key: "ocean", name: "Ocean", accent: "#0f4c81", surface: "#f1f6fb", pageBg: "#ffffff", radius: 8 },
  { key: "forest", name: "Forest", accent: "#166534", surface: "#f1f8f3", pageBg: "#ffffff", radius: 4 },
  { key: "sunset", name: "Sunset", accent: "#c2410c", surface: "#fff7f1", pageBg: "#fffdfb", radius: 12 },
  { key: "violet", name: "Violet", accent: "#6d28d9", surface: "#f7f3fe", pageBg: "#ffffff", radius: 10 },
  { key: "sharp", name: "Sharp", accent: "#111827", surface: "#f3f4f6", pageBg: "#ffffff", radius: 0 },
];

export type ThemeChoice = { key: string; accent?: string };
export const DEFAULT_THEME: ThemeChoice = { key: "classic" };

const HEX = /^#[0-9a-fA-F]{6}$/;
export const isHexColour = (s: unknown): s is string => typeof s === "string" && HEX.test(s);

export const getTheme = (key: string): Theme => THEMES.find((t) => t.key === key) ?? THEMES[0];

const channels = (hex: string): [number, number, number] => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as [number, number, number];
const toHex = (c: number[]) => `#${c.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join("")}`;

const luminance = (hex: string) => {
  const [r, g, b] = channels(hex).map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

/** Text on the accent colour: white or near-black, whichever reads better. */
export const readableOn = (hex: string) => (luminance(hex) > 0.4 ? "#171717" : "#ffffff");
const darken = (hex: string, by: number) => toHex(channels(hex).map((v) => v * (1 - by)));
const tint = (hex: string, amount: number) => toHex(channels(hex).map((v) => v + (255 - v) * amount));

/**
 * The CSS variables for a choice. Only values built here reach the page: a fixed catalog plus a
 * validated #rrggbb colour, so no free text from a setting ever lands in a style attribute.
 */
export const themeVars = (choice: ThemeChoice): Record<string, string> => {
  const base = getTheme(choice.key);
  const accent = isHexColour(choice.accent) ? choice.accent.toLowerCase() : base.accent;
  return {
    "--accent": accent,
    "--accent-hover": darken(accent, 0.18),
    "--accent-fg": readableOn(accent),
    "--surface": isHexColour(choice.accent) ? tint(accent, 0.94) : base.surface,
    "--page-bg": base.pageBg,
    "--radius": `${base.radius}px`,
  };
};
