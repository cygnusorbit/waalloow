import type { MySql2Database } from "drizzle-orm/mysql2";
import { getTenantConfig, setTenantConfig } from "../config/tenant-config.ts";
import { createFalProvider } from "./fal-client.ts";
import { listImageProviders, type ImageProvider } from "./image-provider.ts";
import { createOpenAiProvider } from "./openai-provider.ts";

type Db = MySql2Database<Record<string, unknown>>;

export const AI_VENDORS = ["openai", "fal"] as const;
export type AiVendor = (typeof AI_VENDORS)[number];
export const AI_VENDOR_LABELS: Record<AiVendor, string> = { openai: "OpenAI", fal: "fal.ai" };
export type VendorKeys = Partial<Record<AiVendor, string>>;
/** What the Master typed: text sets a key, "remove" deletes it, undefined leaves it alone. */
export type VendorKeyChange = string | "remove" | undefined;

const NAMESPACE = "ai_keys";
const MAX_KEY = 400;

export class VendorKeyError extends Error {}

export const getVendorKeys = async (db: Db, tenantId: string, secretsKey: Buffer): Promise<VendorKeys> => {
  const v = await getTenantConfig<Record<string, unknown>>(db, tenantId, NAMESPACE, secretsKey);
  const out: VendorKeys = {};
  for (const name of AI_VENDORS) {
    const k = v?.[name];
    if (typeof k === "string" && k) out[name] = k;
  }
  return out;
};

/** Applies the Master's changes to the saved keys. Blank means "keep what is saved". */
export const applyVendorKeyChanges = (current: VendorKeys, changes: Partial<Record<AiVendor, VendorKeyChange>>): VendorKeys => {
  const next: VendorKeys = { ...current };
  for (const name of AI_VENDORS) {
    const c = changes[name];
    if (c === undefined) continue;
    if (c === "remove") { delete next[name]; continue; }
    const t = c.trim();
    if (!t) continue;
    if (t.length > MAX_KEY || /\s/.test(t)) throw new VendorKeyError(`The ${AI_VENDOR_LABELS[name]} key looks wrong: it must be one piece of text with no spaces.`);
    next[name] = t;
  }
  return next;
};

export const saveVendorKeys = (db: Db, tenantId: string, keys: VendorKeys, secretsKey: Buffer) => setTenantConfig(db, tenantId, NAMESPACE, keys, secretsKey);

/** "••••1234": enough to recognise a key, never enough to use it. */
export const maskKey = (k: string): string => `••••${k.slice(-4)}`;

export const buildVendorProvider = (vendor: AiVendor, apiKey: string): ImageProvider =>
  vendor === "openai" ? createOpenAiProvider({ apiKey }) : createFalProvider({ apiKey });

/** Provider names the Master may pick: the ones this server has, plus a vendor whose key is saved here. */
export const availableImageProviders = async (db: Db, tenantId: string, secretsKey: Buffer): Promise<string[]> => {
  const saved = await getVendorKeys(db, tenantId, secretsKey);
  return [...new Set([...listImageProviders(), ...Object.keys(saved)])].sort();
};
