import type { ModuleManifest } from "@/core/modules/types";

export const backscreenManifest: ModuleManifest = {
  key: "backscreen",
  name: "BackScreen",
  version: "0.0.1",
  tablePrefix: "bs_",
  settingsTab: true,
  menu: [
    { key: "bs.create", label: "Create backdrop", href: "/app/backscreen/create", surface: "app", group: "backscreen", defaultPosition: 10 },
    { key: "bs.free", label: "Free backgrounds", href: "/app/backscreen/free", surface: "app", group: "backscreen", defaultPosition: 30 },
    { key: "bs.mine", label: "My backdrops", href: "/app/backscreen", surface: "app", group: "backscreen", defaultPosition: 20 },
  ],
};
