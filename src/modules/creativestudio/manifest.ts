import type { ModuleManifest } from "@/core/modules/types";

export const creativestudioManifest: ModuleManifest = {
  key: "creativestudio",
  name: "CreativeStudio",
  version: "0.0.2",
  tablePrefix: "cs_",
  settingsTab: true,
  settingsLinks: [{ label: "Credit costs", href: "/admin/credits", note: "What Remove background, Upscale and Vectorize cost in credits (Crop is free)" }],
  menu: [
    { key: "cs.home", label: "Studio home", href: "/app/creativestudio", surface: "app", group: "creativestudio", defaultPosition: 10 },
    { key: "cs.remove-background", label: "Remove background", href: "/app/creativestudio/tools/remove-background", surface: "app", group: "creativestudio", defaultPosition: 20 },
    { key: "cs.upscale", label: "Upscale", href: "/app/creativestudio/tools/upscale", surface: "app", group: "creativestudio", defaultPosition: 30 },
    { key: "cs.crop", label: "Crop", href: "/app/creativestudio/tools/crop", surface: "app", group: "creativestudio", defaultPosition: 40 },
    { key: "cs.vectorize", label: "Vectorize", href: "/app/creativestudio/tools/vectorize", surface: "app", group: "creativestudio", defaultPosition: 50 },
    { key: "cs.files", label: "My Files", href: "/app/creativestudio/files", surface: "app", group: "creativestudio", defaultPosition: 90 },
    { key: "cs.credits", label: "Credits", href: "/app/credits", surface: "app", group: "creativestudio", defaultPosition: 95 },
  ],
};
