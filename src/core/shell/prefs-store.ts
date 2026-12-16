import type { MySql2Database } from "drizzle-orm/mysql2";
import { patchExtra, readExtra } from "../site/extra.ts";
import { parsePrefs, type ShellPrefs } from "./prefs.ts";

type Db = MySql2Database<Record<string, unknown>>;

/** The platform defaults the Master set on the Appearance defaults page (only the settings that were saved). */
export const getAppearanceDefaults = async (db: Db, tenantId: string): Promise<Partial<ShellPrefs>> => parsePrefs((await readExtra(db, tenantId)).appearanceDefaults);

export const saveAppearanceDefaults = (db: Db, tenantId: string, prefs: ShellPrefs) => patchExtra(db, tenantId, "appearanceDefaults", prefs);
