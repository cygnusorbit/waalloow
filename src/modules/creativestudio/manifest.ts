import type { ModuleManifest } from "@/core/modules/types";

export const creativestudioManifest: ModuleManifest = {
  key: "creativestudio",
  name: "CreativeStudio",
  version: "0.0.1",
  tablePrefix: "cs_",
  settingsTab: true,
  menu: [
    { key: "cs.home", label: "Studio home", href: "/app/creativestudio", surface: "app", group: "creativestudio", defaultPosition: 10 },
    { key: "cs.files", label: "My Files", href: "/app/creativestudio/files", surface: "app", group: "creativestudio", defaultPosition: 90 },
  ],
};
