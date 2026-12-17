export type Surface = "app" | "tenant" | "admin";

export type ModuleMenuItem = {
  key: string;
  label: string;
  href: string;
  surface: Surface;
  group: string;
  defaultPosition: number;
};

/** Something a plan can unlock, listed in the Plans page dropdown. A key with a dot is a feature; one without is the whole module. limit: true when a number limit makes sense. */
export type UnlockOption = { key: string; label: string; limit?: boolean };

export type ModuleManifest = {
  key: string;
  name: string;
  version: string;
  tablePrefix: string;
  menu: ModuleMenuItem[];
  settingsTab: boolean;
  /** Where this module's settings live. The Module settings page lists them. */
  settingsLinks?: { label: string; href: string; note: string }[];
  /** What a plan can unlock in this module. Filled into the dropdown on the Plans page. */
  unlocks?: UnlockOption[];
};
