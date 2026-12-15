import { createHash, randomBytes, randomUUID } from "node:crypto";
import { and, eq } from "drizzle-orm";
import type { MySql2Database } from "drizzle-orm/mysql2";
import { apiKeys } from "../db/schema.ts";
import { scoped } from "../db/scoped.ts";

type Db = MySql2Database<Record<string, unknown>>;

export class ApiKeyError extends Error {}

export const API_SCOPES = {
  "read:backdrops": "Read the list of backdrops",
  "read:orders": "Read the list of orders",
} as const;
export type ApiScope = keyof typeof API_SCOPES;
export const SCOPE_KEYS = Object.keys(API_SCOPES) as ApiScope[];

const KEY_PREFIX = "wlw_";
export const hashKey = (key: string): string => createHash("sha256").update(key).digest("hex");

/** Makes a key and returns it once. Only its hash and its first characters are stored. The key is long and random, so a plain SHA-256 is enough. */
export const createApiKey = async (db: Db, tenantId: string, input: { name: string; scopes: string[] }): Promise<{ id: string; key: string }> => {
  const name = input.name.replace(/\s+/g, " ").trim();
  if (name.length < 2 || name.length > 80) throw new ApiKeyError("Give the key a name of 2 to 80 characters.");
  const scopes = SCOPE_KEYS.filter((s) => input.scopes.includes(s));
  if (scopes.length === 0) throw new ApiKeyError("Choose at least one thing the key may do.");
  const active = (await scoped(db, { tenantId }).select(apiKeys, eq(apiKeys.ownerId, tenantId))).filter((k) => !k.revokedAt);
  if (active.length >= 25) throw new ApiKeyError("You can have up to 25 active keys. Revoke one first.");
  const key = `${KEY_PREFIX}${randomBytes(32).toString("base64url")}`;
  const id = randomUUID();
  await scoped(db, { tenantId }).insert(apiKeys, { id, ownerType: "tenant", ownerId: tenantId, name, prefix: key.slice(0, 8), keyHash: hashKey(key), scopes: scopes.join(",") });
  return { id, key };
};

export const listApiKeys = (db: Db, tenantId: string) => scoped(db, { tenantId }).select(apiKeys).orderBy(apiKeys.createdAt);

export const revokeApiKey = async (db: Db, tenantId: string, id: string): Promise<void> => {
  await scoped(db, { tenantId }).update(apiKeys, { revokedAt: new Date() }, and(eq(apiKeys.id, id))!);
};

export type ApiCaller = { keyId: string; tenantId: string; scopes: string[]; name: string };

/**
 * Finds the key behind an "Authorization: Bearer wlw_..." header. The tenant is not known until the key is found, so this is the one
 * lookup by hash outside scoped(); everything after it uses the tenant of the key.
 */
export const authenticateApiKey = async (db: Db, header: string | null): Promise<ApiCaller | null> => {
  const m = /^Bearer\s+(wlw_[A-Za-z0-9_-]{20,100})$/.exec(header?.trim() ?? "");
  if (!m) return null;
  const [row] = await db.select().from(apiKeys).where(eq(apiKeys.keyHash, hashKey(m[1] as string))).limit(1);
  if (!row || row.revokedAt) return null;
  const last = row.lastUsedAt?.getTime() ?? 0;
  if (Date.now() - last > 60_000) await scoped(db, { tenantId: row.tenantId }).update(apiKeys, { lastUsedAt: new Date() }, eq(apiKeys.id, row.id));
  return { keyId: row.id, tenantId: row.tenantId, scopes: row.scopes.split(","), name: row.name };
};
