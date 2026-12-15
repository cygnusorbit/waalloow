export type Surface = "app" | "tenant" | "admin";

export type ModuleMenuItem = {
  key: string;
  label: string;
  href: string;
  surface: Surface;
  group: string;
  defaultPosition: number;
};

export type ModuleManifest = {
  key: string;
  name: string;
  version: string;
  tablePrefix: string;
  menu: ModuleMenuItem[];
  settingsTab: boolean;
  /** Where this module's settings live. The Module settings page lists them. */
  settingsLinks?: { label: string; href: string; note: string }[];
};
