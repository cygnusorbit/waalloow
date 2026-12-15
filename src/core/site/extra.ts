import type { MySql2Database } from "drizzle-orm/mysql2";
import { tenantSettings } from "../db/schema.ts";
import { scoped } from "../db/scoped.ts";

type Db = MySql2Database<Record<string, unknown>>;

/** The free-form part of tenant_settings (the same place the legal block lives). */
export const readExtra = async (db: Db, tenantId: string): Promise<Record<string, unknown>> => {
  const [r] = await scoped(db, { tenantId }).select(tenantSettings).limit(1);
  return (r?.extra ?? {}) as Record<string, unknown>;
};

/** Sets one key of `extra` and keeps every other key. */
export const patchExtra = async (db: Db, tenantId: string, key: string, value: unknown): Promise<void> => {
  const extra = { ...(await readExtra(db, tenantId)), [key]: value };
  await scoped(db, { tenantId }).insert(tenantSettings, { extra }).onDuplicateKeyUpdate({ set: { extra } });
};
