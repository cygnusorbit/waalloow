import type { MySql2Database } from "drizzle-orm/mysql2";
import { getTenantConfig, setTenantConfig } from "../config/tenant-config.ts";
import { DEFAULT_BLOCKED_EMAIL_DOMAINS, parseDomainList } from "./email-check.ts";

type Db = MySql2Database<Record<string, unknown>>;

const NAMESPACE = "blocked_email_domains";

/** The throwaway-mail domains we refuse at sign-up: the Master's saved list, or the starting list until one is saved. */
export const getBlockedEmailDomains = async (db: Db, tenantId: string, key: Buffer): Promise<{ domains: string[]; custom: boolean }> => {
  const v = await getTenantConfig<{ domains?: unknown }>(db, tenantId, NAMESPACE, key);
  if (v && Array.isArray(v.domains)) return { domains: v.domains.filter((d): d is string => typeof d === "string"), custom: true };
  return { domains: [...DEFAULT_BLOCKED_EMAIL_DOMAINS], custom: false };
};

/** An empty box, or the starting list left as shown, goes back to the starting list. A list the Master empties on purpose is not possible: refuse nothing by saving one domain. */
export const saveBlockedEmailDomains = async (db: Db, tenantId: string, raw: string, key: Buffer): Promise<{ count: number; custom: boolean }> => {
  const domains = parseDomainList(raw);
  const same = domains.length === DEFAULT_BLOCKED_EMAIL_DOMAINS.length && DEFAULT_BLOCKED_EMAIL_DOMAINS.every((d) => domains.includes(d));
  if (domains.length === 0 || same) {
    await setTenantConfig(db, tenantId, NAMESPACE, {}, key);
    return { count: DEFAULT_BLOCKED_EMAIL_DOMAINS.length, custom: false };
  }
  await setTenantConfig(db, tenantId, NAMESPACE, { domains }, key);
  return { count: domains.length, custom: true };
};
