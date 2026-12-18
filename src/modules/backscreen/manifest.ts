import type { ModuleManifest } from "@/core/modules/types";

export const backscreenManifest: ModuleManifest = {
  key: "backscreen",
  name: "Backdrop",
  version: "0.0.1",
  tablePrefix: "bs_",
  settingsTab: true,
  unlocks: [
    { key: "backscreen", label: "Backdrop (the whole module)" },
    { key: "bs.samples_per_day", label: "Backdrop: samples per day", limit: true },
    { key: "bs.bulk_rows", label: "Backdrop: bulk generation (rows per run)", limit: true },
  ],
  settingsLinks: [
    { label: "Free tries per day and backdrop retention", href: "/admin/platform-settings", note: "Storage, retention and free tries" },
    { label: "Backdrop library", href: "/admin/backdrop-library", note: "The pictures visitors pick for a free backdrop, and where the logo goes" },
    { label: "Credit costs", href: "/admin/credits", note: "What a loop video costs in credits" },
    { label: "AI provider, cost and monthly budget", href: "/admin/ai-providers", note: "Which provider makes the backdrops" },
    { label: "Feature flags", href: "/admin/feature-flags", note: "Loop videos and the setup assistant on or off" },
    { label: "GoHighLevel override", href: "/admin/ghl", note: "Backdrop's own GoHighLevel settings" },
  ],
  menu: [
    { key: "bs.create", label: "Create backdrop", href: "/app/backscreen/create", surface: "app", group: "Backdrop", defaultPosition: 10 },
    { key: "bs.free", label: "Free backgrounds", href: "/app/backscreen/free", surface: "app", group: "Backdrop", defaultPosition: 30 },
    { key: "bs.mine", label: "My backdrops", href: "/app/backscreen", surface: "app", group: "Backdrop", defaultPosition: 20 },
    { key: "bs.bulk", label: "Bulk generation", href: "/app/backscreen/bulk", surface: "app", group: "Backdrop", defaultPosition: 40 },
  ],
};
