/**
 * How the admin and the customer app look for one person: light or dark, skin, menu, bar and page width, direction
 * and a main colour. Pure code (no database), so the shell, the admin form and the tests share it.
 *
 * Two layers: the platform defaults (the Master edits them on the Appearance defaults page) and the person's own
 * choices, kept in a cookie. Only the choices the person changed are in the cookie, so a new default reaches
 * everyone who never changed that setting.
 */
import { isHexColour } from "../themes/themes.ts";

export class PrefsError extends Error {}

export const COOKIE_NAME = "wl_shell";

export const MODES = ["light", "dark", "system"] as const;
export const SKINS = ["default", "bordered"] as const;
export const MENUS = ["expanded", "collapsed"] as const;
export const NAVBARS = ["sticky", "static", "hidden"] as const;
export const CONTENTS = ["compact", "wide"] as const;
export const DIRS = ["ltr", "rtl"] as const;

export type ShellPrefs = {
  mode: (typeof MODES)[number];
  skin: (typeof SKINS)[number];
  /** true = dark side menu, false = light side menu, null = the theme decides. */
  semiDark: boolean | null;
  menu: (typeof MENUS)[number];
  navbar: (typeof NAVBARS)[number];
  content: (typeof CONTENTS)[number];
  dir: (typeof DIRS)[number];
  /** A #rrggbb main colour, or null to keep the theme's. */
  primary: string | null;
};

export const DEFAULT_PREFS: ShellPrefs = { mode: "light", skin: "default", semiDark: null, menu: "expanded", navbar: "sticky", content: "compact", dir: "ltr", primary: null };

/** Five ready colours in the Customizer; a colour picker covers the rest. */
export const PRESET_COLOURS = ["#7367f0", "#0d9394", "#ffab1d", "#eb3d63", "#2092ec"] as const;

const oneOf = <T extends string>(list: readonly T[], v: unknown): v is T => typeof v === "string" && (list as readonly string[]).includes(v);

/** Keeps only the valid keys of whatever was stored or sent. Unknown keys and bad values are dropped, never thrown. */
export const parsePrefs = (raw: unknown): Partial<ShellPrefs> => {
  const s = (raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {}) as Record<string, unknown>;
  const out: Partial<ShellPrefs> = {};
  if (oneOf(MODES, s.mode)) out.mode = s.mode;
  if (oneOf(SKINS, s.skin)) out.skin = s.skin;
  if (typeof s.semiDark === "boolean" || s.semiDark === null) out.semiDark = s.semiDark;
  if (oneOf(MENUS, s.menu)) out.menu = s.menu;
  if (oneOf(NAVBARS, s.navbar)) out.navbar = s.navbar;
  if (oneOf(CONTENTS, s.content)) out.content = s.content;
  if (oneOf(DIRS, s.dir)) out.dir = s.dir;
  if (s.primary === null) out.primary = null;
  else if (isHexColour(s.primary)) out.primary = s.primary.toLowerCase();
  return out;
};

export const prefsFromCookie = (value: string | undefined): Partial<ShellPrefs> => {
  if (!value) return {};
  try {
    return parsePrefs(JSON.parse(decodeURIComponent(value)));
  } catch {
    return {};
  }
};

export const cookieValue = (own: Partial<ShellPrefs>): string => encodeURIComponent(JSON.stringify(parsePrefs(own)));

/** Built-in defaults, then the platform defaults, then the person's own choices. */
export const resolvePrefs = (platform: Partial<ShellPrefs>, own: Partial<ShellPrefs>): ShellPrefs => ({ ...DEFAULT_PREFS, ...platform, ...own });

/** The attributes the shell root carries. The stylesheet keys everything on these. */
export const shellAttrs = (p: ShellPrefs): Record<string, string> => ({
  dir: p.dir,
  "data-mode": p.mode,
  "data-skin": p.skin,
  "data-menu": p.menu,
  "data-navbar": p.navbar,
  "data-content": p.content,
  ...(p.semiDark === null ? {} : { "data-semi": p.semiDark ? "on" : "off" }),
});

/** Checks the Appearance defaults form (every value arrives as text). A blank colour means "keep the theme's". */
export const validateAppearanceDefaults = (raw: Record<string, string>): ShellPrefs => {
  const pick = <T extends string>(list: readonly T[], key: string, label: string): T => {
    const v = (raw[key] ?? "").trim();
    if (!oneOf(list, v)) throw new PrefsError(`${label}: choose one of the listed options.`);
    return v;
  };
  const semi = (raw.semiDark ?? "").trim();
  if (!["auto", "on", "off"].includes(semi)) throw new PrefsError("Semi dark: choose one of the listed options.");
  const colour = (raw.primary ?? "").trim();
  if (colour !== "" && !isHexColour(colour)) throw new PrefsError("Primary colour: use a colour like #7367f0, or leave it empty.");
  return {
    mode: pick(MODES, "mode", "Theme"),
    skin: pick(SKINS, "skin", "Skin"),
    semiDark: semi === "auto" ? null : semi === "on",
    menu: pick(MENUS, "menu", "Menu"),
    navbar: pick(NAVBARS, "navbar", "Navbar type"),
    content: pick(CONTENTS, "content", "Content"),
    dir: pick(DIRS, "dir", "Direction"),
    primary: colour === "" ? null : colour.toLowerCase(),
  };
};
