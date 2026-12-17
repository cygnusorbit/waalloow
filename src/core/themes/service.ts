import type { MySql2Database } from "drizzle-orm/mysql2";
import { getTenantConfig, setTenantConfig } from "../config/tenant-config.ts";
import { DEFAULT_THEME, getTheme, isHexColour, THEMES, type ThemeChoice } from "./themes.ts";

type Db = MySql2Database<Record<string, unknown>>;
const NONE = Buffer.alloc(32); // the "theme" namespace is not secret, so the key is not used

export const getThemeChoice = async (db: Db, tenantId: string): Promise<ThemeChoice> => {
  const saved = await getTenantConfig<Partial<ThemeChoice>>(db, tenantId, "theme", NONE);
  if (!saved || typeof saved.key !== "string") return DEFAULT_THEME;
  return { key: getTheme(saved.key).key, accent: isHexColour(saved.accent) ? saved.accent : undefined };
};

/** The saved choice, or null when nobody has chosen yet (the admin then keeps its built-in look). */
export const getSavedThemeChoice = async (db: Db, tenantId: string): Promise<ThemeChoice | null> => {
  const saved = await getTenantConfig<Partial<ThemeChoice>>(db, tenantId, "theme", NONE);
  if (!saved || typeof saved.key !== "string") return null;
  return { key: getTheme(saved.key).key, accent: isHexColour(saved.accent) ? saved.accent : undefined };
};

export const saveThemeChoice = async (db: Db, tenantId: string, input: { key: string; accent?: string }): Promise<ThemeChoice> => {
  if (!THEMES.some((t) => t.key === input.key)) throw new Error("Pick one of the themes.");
  const accent = input.accent?.trim() ? input.accent.trim() : undefined;
  if (accent && !isHexColour(accent)) throw new Error("The accent colour must look like #1a2b3c.");
  const choice: ThemeChoice = { key: input.key, accent };
  await setTenantConfig(db, tenantId, "theme", choice, NONE);
  return choice;
};
