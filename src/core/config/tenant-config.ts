import { randomUUID } from "node:crypto";
import { and, eq } from "drizzle-orm";
import type { MySql2Database } from "drizzle-orm/mysql2";
import { decryptSecret, encryptSecret } from "../crypto/secrets.ts";
import { tenantConfig } from "../db/schema.ts";

/** Namespaces that hold credentials are always encrypted. */
export const SECRET_NAMESPACES = new Set(["email", "email_google", "ghl", "captcha", "ai_keys"]);
/** "ghl" and per-module overrides such as "ghl:backscreen" hold tokens, so both are encrypted. */
export const isSecretNamespace = (ns: string) => SECRET_NAMESPACES.has(ns) || ns.startsWith("ghl:");

export const getTenantConfig = async <T = unknown>(
  db: MySql2Database<Record<string, unknown>>,
  tenantId: string,
  namespace: string,
  key: Buffer,
): Promise<T | null> => {
  const [row] = await db
    .select()
    .from(tenantConfig)
    .where(and(eq(tenantConfig.tenantId, tenantId), eq(tenantConfig.namespace, namespace)))
    .limit(1);
  if (!row) return null;
  return JSON.parse(row.encrypted ? decryptSecret(row.value, key) : row.value) as T;
};

export const setTenantConfig = async (
  db: MySql2Database<Record<string, unknown>>,
  tenantId: string,
  namespace: string,
  value: unknown,
  key: Buffer,
): Promise<void> => {
  const encrypted = isSecretNamespace(namespace);
  const json = JSON.stringify(value);
  const stored = encrypted ? encryptSecret(json, key) : json;
  await db
    .insert(tenantConfig)
    .values({ id: randomUUID(), tenantId, namespace, value: stored, encrypted })
    .onDuplicateKeyUpdate({ set: { value: stored, encrypted } });
};
