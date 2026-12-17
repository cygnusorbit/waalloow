import type { ModuleManifest } from "@/core/modules/types";

export const backscreenManifest: ModuleManifest = {
  key: "backscreen",
  name: "BackScreen",
  version: "0.0.1",
  tablePrefix: "bs_",
  settingsTab: true,
  unlocks: [
    { key: "backscreen", label: "BackScreen (the whole module)" },
    { key: "bs.samples_per_day", label: "BackScreen: samples per day", limit: true },
  ],
  settingsLinks: [
    { label: "Free tries per day and backdrop retention", href: "/admin/platform-settings", note: "Storage, retention and free tries" },
    { label: "Credit costs", href: "/admin/credits", note: "What a loop video costs in credits" },
    { label: "AI provider, cost and monthly budget", href: "/admin/ai-providers", note: "Which provider makes the backdrops" },
    { label: "Feature flags", href: "/admin/feature-flags", note: "Loop videos and the setup assistant on or off" },
    { label: "GoHighLevel override", href: "/admin/ghl", note: "BackScreen's own GoHighLevel settings" },
  ],
  menu: [
    { key: "bs.create", label: "Create backdrop", href: "/app/backscreen/create", surface: "app", group: "BackScreen", defaultPosition: 10 },
    { key: "bs.free", label: "Free backgrounds", href: "/app/backscreen/free", surface: "app", group: "BackScreen", defaultPosition: 30 },
    { key: "bs.mine", label: "My backdrops", href: "/app/backscreen", surface: "app", group: "BackScreen", defaultPosition: 20 },
  ],
};
