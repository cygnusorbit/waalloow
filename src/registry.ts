import type { ModuleManifest } from "@/core/modules/types";
import { backscreenManifest } from "@/modules/backscreen/manifest";
import { creativestudioManifest } from "@/modules/creativestudio/manifest";

export const modules: ModuleManifest[] = [backscreenManifest, creativestudioManifest];
