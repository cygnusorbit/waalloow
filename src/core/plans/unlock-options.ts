import { coreUnlocks } from "../modules/core.ts";
import type { ModuleManifest, UnlockOption } from "../modules/types.ts";

/** One row of the "What this plan unlocks" list as the form holds it. limit and days are text so an empty box means none. */
export type UnlockRow = { key: string; limit: string; days: string };

/** Everything a plan can unlock: the platform's own items, then what each module declares in its manifest. */
export const unlockOptions = (manifests: ModuleManifest[]): UnlockOption[] => [...coreUnlocks, ...manifests.flatMap((m) => m.unlocks ?? [])];
