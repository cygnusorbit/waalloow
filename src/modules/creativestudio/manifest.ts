import type { ModuleManifest } from "@/core/modules/types";

export const creativestudioManifest: ModuleManifest = {
  key: "creativestudio",
  name: "CreativeStudio",
  version: "0.0.6",
  tablePrefix: "cs_",
  settingsTab: true,
  settingsLinks: [
    { label: "Credit costs", href: "/admin/credits", note: "What each CreativeStudio tool costs in credits (Crop is free)" },
    { label: "Moderation", href: "/admin/moderation", note: "Blocked words and refused requests" },
  ],
  menu: [
    { key: "cs.home", label: "Studio home", href: "/app/creativestudio", surface: "app", group: "creativestudio", defaultPosition: 10 },
    { key: "cs.logo-designer", label: "Logo designer", href: "/app/creativestudio/tools/logo-designer", surface: "app", group: "creativestudio", defaultPosition: 11 },
    { key: "cs.headshots", label: "Headshots", href: "/app/creativestudio/tools/headshots", surface: "app", group: "creativestudio", defaultPosition: 12 },
    { key: "cs.generate-image", label: "Generate image", href: "/app/creativestudio/tools/generate-image", surface: "app", group: "creativestudio", defaultPosition: 12 },
    { key: "cs.design-poster", label: "Design poster", href: "/app/creativestudio/tools/design-poster", surface: "app", group: "creativestudio", defaultPosition: 13 },
    { key: "cs.edit-photo", label: "Edit photo", href: "/app/creativestudio/tools/edit-photo", surface: "app", group: "creativestudio", defaultPosition: 14 },
    { key: "cs.restyle", label: "Restyle", href: "/app/creativestudio/tools/restyle", surface: "app", group: "creativestudio", defaultPosition: 16 },
    { key: "cs.expand-image", label: "Expand image", href: "/app/creativestudio/tools/expand-image", surface: "app", group: "creativestudio", defaultPosition: 18 },
    { key: "cs.enhance", label: "Enhance", href: "/app/creativestudio/tools/enhance", surface: "app", group: "creativestudio", defaultPosition: 19 },
    { key: "cs.remove-background", label: "Remove background", href: "/app/creativestudio/tools/remove-background", surface: "app", group: "creativestudio", defaultPosition: 20 },
    { key: "cs.brand-mockup", label: "Brand mockup", href: "/app/creativestudio/tools/brand-mockup", surface: "app", group: "creativestudio", defaultPosition: 25 },
    { key: "cs.upscale", label: "Upscale", href: "/app/creativestudio/tools/upscale", surface: "app", group: "creativestudio", defaultPosition: 30 },
    { key: "cs.crop", label: "Crop", href: "/app/creativestudio/tools/crop", surface: "app", group: "creativestudio", defaultPosition: 40 },
    { key: "cs.vectorize", label: "Vectorize", href: "/app/creativestudio/tools/vectorize", surface: "app", group: "creativestudio", defaultPosition: 50 },
    { key: "cs.files", label: "My Files", href: "/app/creativestudio/files", surface: "app", group: "creativestudio", defaultPosition: 90 },
    { key: "cs.credits", label: "Credits", href: "/app/credits", surface: "app", group: "creativestudio", defaultPosition: 95 },
  ],
};
