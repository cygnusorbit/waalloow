import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import type { MySql2Database } from "drizzle-orm/mysql2";
import { parseLimitOverrides } from "./limit-overrides.ts";
import { tenantContracts, tenantDomains, tenantSettings, tenants, tenantUsers, user } from "../db/schema.ts";
import { scoped } from "../db/scoped.ts";
import { getPlatformTenantId } from "../tenancy/platform.ts";

type Db = MySql2Database<Record<string, unknown>>;

export class TenantError extends Error {}

export const CREATABLE_TYPES = { white_label: "White Label", enterprise: "Enterprise" } as const;
export type CreatableType = keyof typeof CREATABLE_TYPES;

export type CreateTenantInput = {
  name: string;
  type: string;
  contactEmail: string;
  country: string;
  currency: string;
  timezone: string;
  language: string;
  domain: string;
  startsAt: string;
  termMonths: string;
  notes: string;
  firstAdminEmail: string;
};

const DOMAIN = /^(?=.{4,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export type ValidTenant = {
  name: string; type: CreatableType; contactEmail: string | null; country: string | null; currency: string | null; timezone: string | null; language: string | null;
  domain: string | null; startsAt: Date | null; termMonths: number | null; renewsAt: Date | null; notes: string | null; firstAdminEmail: string | null;
};

const addMonths = (d: Date, n: number) => {
  const r = new Date(d.getTime());
  r.setUTCMonth(r.getUTCMonth() + n);
  return r;
};

const parseDay = (s: string, label: string): Date | null => {
  const t = s.trim();
  if (!t) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(t) || Number.isNaN(Date.parse(`${t}T00:00:00Z`))) throw new TenantError(`${label} must be a date such as 2026-12-31.`);
  return new Date(`${t}T00:00:00Z`);
};

/** Checks the Create tenant form. Throws TenantError with a message that is safe to show. */
export const validateTenant = (raw: CreateTenantInput): ValidTenant => {
  const name = raw.name.replace(/\s+/g, " ").trim();
  if (name.length < 2 || name.length > 191) throw new TenantError("Enter the tenant name (2 to 191 characters).");
  if (!(raw.type in CREATABLE_TYPES)) throw new TenantError("Choose White Label or Enterprise.");
  const email = raw.contactEmail.trim().toLowerCase();
  if (email && (!EMAIL.test(email) || email.length > 191)) throw new TenantError("Enter a valid contact email.");
  const country = raw.country.trim().toUpperCase();
  if (country && !/^[A-Z]{2}$/.test(country)) throw new TenantError("Country is two letters, such as TH.");
  const currency = raw.currency.trim().toUpperCase();
  if (currency && !/^[A-Z]{3}$/.test(currency)) throw new TenantError("Currency is three letters, such as USD.");
  const domain = raw.domain.trim().toLowerCase();
  if (domain && !DOMAIN.test(domain)) throw new TenantError("Enter a domain such as shop.example.com.");
  const admin = raw.firstAdminEmail.trim().toLowerCase();
  if (admin && (!EMAIL.test(admin) || admin.length > 191)) throw new TenantError("Enter a valid email for the first admin.");
  const startsAt = parseDay(raw.startsAt, "Contract start");
  const termText = raw.termMonths.trim();
  let termMonths: number | null = null;
  if (termText) {
    if (!/^\d{1,3}$/.test(termText) || Number(termText) < 1 || Number(termText) > 120) throw new TenantError("Contract term is a whole number of months from 1 to 120.");
    termMonths = Number(termText);
  }
  if (termMonths && !startsAt) throw new TenantError("Enter the contract start date when you set a term.");
  const notes = raw.notes.trim();
  if (notes.length > 2000) throw new TenantError("Notes can be up to 2000 characters.");
  return {
    name, type: raw.type as CreatableType, contactEmail: email || null, country: country || null, currency: currency || null, timezone: raw.timezone.trim() || null,
    language: raw.language.trim() || null, domain: domain || null, startsAt, termMonths, renewsAt: startsAt && termMonths ? addMonths(startsAt, termMonths) : null,
    notes: notes || null, firstAdminEmail: admin || null,
  };
};

/**
 * Creates a White Label or Enterprise tenant under the platform tenant, with its settings, contract record and an optional domain
 * (not verified). The first admin is added now when that person already has an account; otherwise the address is kept for later.
 */
export const createTenant = async (db: Db, v: ValidTenant): Promise<{ id: string; adminAttached: boolean }> => {
  const platformId = await getPlatformTenantId(db);
  if (!platformId) throw new TenantError("The platform tenant does not exist yet. Run the seed first.");
  if (v.domain) {
    const [taken] = await db.select({ id: tenantDomains.id }).from(tenantDomains).where(eq(tenantDomains.host, v.domain)).limit(1);
    if (taken) throw new TenantError("That domain already belongs to a tenant.");
  }
  const id = randomUUID();
  let adminAttached = false;
  await db.transaction(async (tx) => {
    await tx.insert(tenants).values({ id, type: v.type, status: "active", name: v.name, parentId: platformId });
    await tx.insert(tenantSettings).values({
      tenantId: id, businessName: v.name, contactEmail: v.contactEmail, country: v.country, currency: v.currency, timezone: v.timezone, language: v.language,
      extra: v.firstAdminEmail ? { firstAdminEmail: v.firstAdminEmail } : null,
    });
    await tx.insert(tenantContracts).values({ id: randomUUID(), tenantId: id, startsAt: v.startsAt, renewsAt: v.renewsAt, termMonths: v.termMonths, notes: v.notes });
    if (v.domain) await tx.insert(tenantDomains).values({ id: randomUUID(), tenantId: id, host: v.domain });
    if (v.firstAdminEmail) {
      const [u] = await tx.select({ id: user.id }).from(user).where(eq(user.email, v.firstAdminEmail)).limit(1);
      if (u) {
        await tx.insert(tenantUsers).values({ id: randomUUID(), tenantId: id, userId: u.id, role: "owner" });
        adminAttached = true;
      }
    }
  });
  return { id, adminAttached };
};

export const listTenants = async (db: Db) => {
  const rows = await db.select().from(tenants).orderBy(tenants.createdAt);
  const out = [];
  for (const t of rows) {
    const [contract] = await scoped(db, { tenantId: t.id }).select(tenantContracts).limit(1);
    const domains = await scoped(db, { tenantId: t.id }).select(tenantDomains);
    out.push({ ...t, contract: contract ?? null, domains: domains.map((d) => d.host) });
  }
  return out;
};

export const getTenantDetail = async (db: Db, id: string) => {
  const [t] = await db.select().from(tenants).where(eq(tenants.id, id)).limit(1);
  if (!t) return null;
  const [contract] = await scoped(db, { tenantId: id }).select(tenantContracts).limit(1);
  const [settings] = await scoped(db, { tenantId: id }).select(tenantSettings).limit(1);
  const domains = await scoped(db, { tenantId: id }).select(tenantDomains);
  return { tenant: t, contract: contract ?? null, settings: settings ?? null, domains };
};

export type ContractInput = { startsAt: string; termMonths: string; renewsAt: string; notes: string; limits?: string };

export const saveContract = async (db: Db, tenantId: string, raw: ContractInput): Promise<void> => {
  const startsAt = parseDay(raw.startsAt, "Contract start");
  const termText = raw.termMonths.trim();
  if (termText && (!/^\d{1,3}$/.test(termText) || Number(termText) < 1 || Number(termText) > 120)) throw new TenantError("Contract term is a whole number of months from 1 to 120.");
  const termMonths = termText ? Number(termText) : null;
  const notes = raw.notes.trim();
  if (notes.length > 2000) throw new TenantError("Notes can be up to 2000 characters.");
  let limitOverrides: Record<string, number | null> | undefined;
  try {
    if (raw.limits !== undefined) limitOverrides = parseLimitOverrides(raw.limits);
  } catch (e) {
    throw new TenantError(e instanceof Error ? e.message : "Custom limits are not valid.");
  }
  const s = scoped(db, { tenantId });
  const [existing] = await s.select(tenantContracts).limit(1);
  // A renewal date left as it was, while the start or term changed, is worked out again from the new start and term.
  const typed = parseDay(raw.renewsAt, "Renewal date");
  const day = (d: Date | null | undefined) => d?.toISOString().slice(0, 10) ?? null;
  const termOrStartChanged = day(startsAt) !== day(existing?.startsAt) || termMonths !== (existing?.termMonths ?? null);
  const keepTyped = typed && !(termOrStartChanged && day(typed) === day(existing?.renewsAt));
  const renewsAt = keepTyped ? typed : startsAt && termMonths ? addMonths(startsAt, termMonths) : typed;
  const limits = limitOverrides === undefined ? {} : { limitOverrides };
  if (existing) await s.update(tenantContracts, { startsAt, termMonths, renewsAt, notes: notes || null, ...limits }, eq(tenantContracts.id, existing.id));
  else await s.insert(tenantContracts, { id: randomUUID(), startsAt, termMonths, renewsAt, notes: notes || null, ...limits });
};

/** Suspending stops the tenant's addresses from opening (suspended tenants never resolve). The platform tenant cannot be changed. */
export const setTenantStatus = async (db: Db, tenantId: string, status: "active" | "suspended" | "terminated"): Promise<void> => {
  const [t] = await db.select().from(tenants).where(eq(tenants.id, tenantId)).limit(1);
  if (!t) throw new TenantError("Tenant not found.");
  if (t.type === "platform") throw new TenantError("The platform tenant cannot be suspended or ended.");
  await db.update(tenants).set({ status }).where(eq(tenants.id, tenantId));
};
