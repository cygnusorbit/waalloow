/**
 * The words on the controls of the top bar, the side menu and the Customizer panel. Each one is a setting the Master (or an editor) can
 * change on the Menu & Labels page; an empty box means "use the default". This file is plain (no database), so
 * the client form and the tests can use it.
 */
export class UiLabelsError extends Error {}

export const MAX_LABEL = 40;

export const UI_LABEL_FIELDS = [
  { key: "searchPlaceholder", label: "Search box", hint: "Shown inside the search box in the top bar.", default: "Search menu", group: "Top bar and side menu" },
  { key: "searchEmpty", label: "Search with no result", hint: "Shown when no menu item matches what was typed.", default: "No menu item matches", group: "Top bar and side menu" },
  { key: "openMenu", label: "Open menu button (phones)", hint: "Name of the button that opens the side menu on a small screen. Screen readers read it.", default: "Menu", group: "Top bar and side menu" },
  { key: "account", label: "Account button", hint: "Name of the round avatar button. Screen readers read it.", default: "Account", group: "Top bar and side menu" },
  { key: "collapseMenu", label: "Collapse menu button", hint: "Name of the button that makes the side menu narrow.", default: "Collapse menu", group: "Buttons in the top bar" },
  { key: "expandMenu", label: "Expand menu button", hint: "Name of the button that makes the side menu wide again.", default: "Expand menu", group: "Buttons in the top bar" },
  { key: "switchToDark", label: "Switch to dark button", hint: "Name of the sun and moon button while the light look is on.", default: "Switch to dark mode", group: "Buttons in the top bar" },
  { key: "switchToLight", label: "Switch to light button", hint: "Name of the sun and moon button while the dark look is on.", default: "Switch to light mode", group: "Buttons in the top bar" },
  { key: "customizerOpen", label: "Open customizer button", hint: "Name of the round settings button at the edge of the page.", default: "Open customizer", group: "Buttons in the top bar" },
  { key: "customizerTitle", label: "Panel title", hint: "The heading of the customizer panel.", default: "Customizer", group: "Customizer panel" },
  { key: "customizerSubtitle", label: "Panel subtitle", hint: "The line under the heading.", default: "Customize and preview in real time", group: "Customizer panel" },
  { key: "customizerClose", label: "Close button", hint: "Name of the button that closes the panel.", default: "Close customizer", group: "Customizer panel" },
  { key: "customizerReset", label: "Reset button", hint: "The button that goes back to the platform defaults.", default: "Reset to defaults", group: "Customizer panel" },
  { key: "sectionTheming", label: "Section: theming", hint: "Heading of the first group of settings.", default: "Theming", group: "Customizer panel" },
  { key: "sectionLayout", label: "Section: layout", hint: "Heading of the second group of settings.", default: "Layout", group: "Customizer panel" },
  { key: "primaryColour", label: "Primary colour", hint: "Name of the colour setting.", default: "Primary colour", group: "Customizer options" },
  { key: "customColour", label: "Custom colour", hint: "Name of the colour picker.", default: "Custom colour", group: "Customizer options" },
  { key: "themeMode", label: "Theme", hint: "Name of the light, dark or system setting.", default: "Theme", group: "Customizer options" },
  { key: "modeLight", label: "Option: light", hint: "", default: "Light", group: "Customizer options" },
  { key: "modeDark", label: "Option: dark", hint: "", default: "Dark", group: "Customizer options" },
  { key: "modeSystem", label: "Option: system", hint: "", default: "System", group: "Customizer options" },
  { key: "skins", label: "Skins", hint: "Name of the default or bordered setting.", default: "Skins", group: "Customizer options" },
  { key: "skinDefault", label: "Option: default skin", hint: "", default: "Default", group: "Customizer options" },
  { key: "skinBordered", label: "Option: bordered skin", hint: "", default: "Bordered", group: "Customizer options" },
  { key: "semiDark", label: "Semi dark", hint: "Name of the switch that makes the side menu dark.", default: "Semi dark", group: "Customizer options" },
  { key: "menuSetting", label: "Menu", hint: "Name of the expanded or collapsed setting.", default: "Menu", group: "Customizer options" },
  { key: "menuExpanded", label: "Option: expanded", hint: "", default: "Expanded", group: "Customizer options" },
  { key: "menuCollapsed", label: "Option: collapsed", hint: "", default: "Collapsed", group: "Customizer options" },
  { key: "navbarType", label: "Navbar type", hint: "Name of the sticky, static or hidden setting.", default: "Navbar type", group: "Customizer options" },
  { key: "navbarSticky", label: "Option: sticky", hint: "", default: "Sticky", group: "Customizer options" },
  { key: "navbarStatic", label: "Option: static", hint: "", default: "Static", group: "Customizer options" },
  { key: "navbarHidden", label: "Option: hidden", hint: "", default: "Hidden", group: "Customizer options" },
  { key: "contentSetting", label: "Content", hint: "Name of the compact or wide setting.", default: "Content", group: "Customizer options" },
  { key: "contentCompact", label: "Option: compact", hint: "", default: "Compact", group: "Customizer options" },
  { key: "contentWide", label: "Option: wide", hint: "", default: "Wide", group: "Customizer options" },
  { key: "direction", label: "Direction", hint: "Name of the left to right or right to left setting.", default: "Direction", group: "Customizer options" },
  { key: "dirLtr", label: "Option: left to right", hint: "", default: "Left to right", group: "Customizer options" },
  { key: "dirRtl", label: "Option: right to left", hint: "", default: "Right to left", group: "Customizer options" },
] as const;

export type UiLabelKey = (typeof UI_LABEL_FIELDS)[number]["key"];
export type UiLabels = Record<UiLabelKey, string>;

export const DEFAULT_UI_LABELS = Object.fromEntries(UI_LABEL_FIELDS.map((f) => [f.key, f.default])) as UiLabels;

const hasControlCharacter = (s: string): boolean => [...s].some((c) => c.charCodeAt(0) < 32 || c.charCodeAt(0) === 127);

/** Checks the form. A blank box becomes the default. */
export const validateUiLabels = (raw: Partial<Record<UiLabelKey, string>>): UiLabels => {
  const out: UiLabels = { ...DEFAULT_UI_LABELS };
  for (const f of UI_LABEL_FIELDS) {
    const v = String(raw[f.key] ?? "").trim();
    if (v === "") continue;
    if (v.length > MAX_LABEL) throw new UiLabelsError(`${f.label} can be at most ${MAX_LABEL} characters.`);
    if (hasControlCharacter(v)) throw new UiLabelsError(`${f.label} cannot hold line breaks or control characters.`);
    out[f.key] = v;
  }
  return out;
};

/** Only the labels that differ from the default are stored, so a better default later reaches everyone who never changed it. */
export const changedLabels = (labels: UiLabels): Partial<UiLabels> =>
  Object.fromEntries(UI_LABEL_FIELDS.filter((f) => labels[f.key] !== f.default).map((f) => [f.key, labels[f.key]])) as Partial<UiLabels>;

/** Reads what is stored. Anything missing, too long or odd falls back to the default for that one label. */
export const labelsFromStored = (stored: unknown): UiLabels => {
  const s = (stored && typeof stored === "object" ? stored : {}) as Record<string, unknown>;
  const out: UiLabels = { ...DEFAULT_UI_LABELS };
  for (const f of UI_LABEL_FIELDS) {
    const v = s[f.key];
    if (typeof v === "string" && v.trim() !== "" && v.length <= MAX_LABEL && !hasControlCharacter(v)) out[f.key] = v.trim();
  }
  return out;
};
