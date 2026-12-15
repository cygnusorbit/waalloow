import type { MySql2Database } from "drizzle-orm/mysql2";
import { tenantDomains, tenantSettings } from "../db/schema.ts";
import { scoped } from "../db/scoped.ts";

type Db = MySql2Database<Record<string, unknown>>;

export class SettingsError extends Error {}

/** The wording next to the marketing consent switch until the Master changes it. */
export const DEFAULT_CONSENT_TEXT = "Send me product news and offers. I can unsubscribe at any time.";

export type GeneralSettings = {
  businessName: string;
  legalName: string;
  contactEmail: string;
  country: string;
  region: string;
  taxId: string;
  currency: string;
  timezone: string;
  language: string;
  taxMode: "" | "inclusive" | "exclusive";
  invoicePrefix: string;
};
export type LegalSettings = { consentText: string; privacyUrl: string; termsUrl: string };

export const EMPTY_GENERAL: GeneralSettings = {
  businessName: "", legalName: "", contactEmail: "", country: "", region: "", taxId: "", currency: "", timezone: "", language: "", taxMode: "", invoicePrefix: "",
};
export const DEFAULT_LEGAL: LegalSettings = { consentText: DEFAULT_CONSENT_TEXT, privacyUrl: "", termsUrl: "" };

const validTimezone = (tz: string): boolean => {
  try {
    new Intl.DateTimeFormat("en", { timeZone: tz });
    return true;
  } catch {
    return false;
  }
};

const tooLong = (label: string, value: string, max: number) => {
  if (value.length > max) throw new SettingsError(`${label} can be at most ${max} characters.`);
};

/** Checks the General form. Empty means "not set". Country and currency are stored in capitals. */
export const validateGeneral = (raw: Record<keyof GeneralSettings, string>): GeneralSettings => {
  const v = Object.fromEntries(Object.entries(raw).map(([k, x]) => [k, String(x ?? "").trim()])) as Record<keyof GeneralSettings, string>;
  tooLong("Business name", v.businessName, 191);
  tooLong("Legal name", v.legalName, 191);
  tooLong("Region", v.region, 100);
  tooLong("Tax or VAT ID", v.taxId, 64);
  if (v.contactEmail && (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.contactEmail) || v.contactEmail.length > 191)) throw new SettingsError("Enter a valid contact email.");
  if (v.country && !/^[A-Za-z]{2}$/.test(v.country)) throw new SettingsError("Country is the two-letter code, for example TH or US.");
  if (v.currency && !/^[A-Za-z]{3}$/.test(v.currency)) throw new SettingsError("Currency is the three-letter code, for example USD or THB.");
  if (v.timezone && !validTimezone(v.timezone)) throw new SettingsError("Time zone must be a name like Asia/Bangkok or America/New_York.");
  if (v.language && !/^[A-Za-z]{2,3}(-[A-Za-z0-9]{2,8})*$/.test(v.language)) throw new SettingsError("Language is a code like en or th-TH.");
  if (v.taxMode !== "" && v.taxMode !== "inclusive" && v.taxMode !== "exclusive") throw new SettingsError("Choose whether prices include tax.");
  if (v.invoicePrefix && !/^[A-Za-z0-9-]{1,16}$/.test(v.invoicePrefix)) throw new SettingsError("The invoice prefix can use letters, numbers and dashes, up to 16 characters.");
  return { ...v, country: v.country.toUpperCase(), currency: v.currency.toUpperCase(), taxMode: v.taxMode as GeneralSettings["taxMode"] };
};

const isAddress = (u: string) => u === "" || (u.startsWith("https://") && !/\s/.test(u)) || (u.startsWith("/") && !u.startsWith("//") && !/\s/.test(u));

/** Checks the Legal form. The consent wording is required; the two addresses are optional (https:// or a path on this site). */
export const validateLegal = (raw: Record<keyof LegalSettings, string>): LegalSettings => {
  const consentText = String(raw.consentText ?? "").trim();
  const privacyUrl = String(raw.privacyUrl ?? "").trim();
  const termsUrl = String(raw.termsUrl ?? "").trim();
  if (!consentText) throw new SettingsError("The marketing consent wording cannot be empty.");
  tooLong("The marketing consent wording", consentText, 300);
  if (!isAddress(privacyUrl) || privacyUrl.length > 255) throw new SettingsError("The privacy policy address must start with https:// or /.");
  if (!isAddress(termsUrl) || termsUrl.length > 255) throw new SettingsError("The terms address must start with https:// or /.");
  return { consentText, privacyUrl, termsUrl };
};

const nullIfEmpty = (s: string) => (s === "" ? null : s);

export const getGeneralSettings = async (db: Db, tenantId: string): Promise<GeneralSettings> => {
  const [r] = await scoped(db, { tenantId }).select(tenantSettings).limit(1);
  if (!r) return { ...EMPTY_GENERAL };
  return {
    businessName: r.businessName ?? "", legalName: r.legalName ?? "", contactEmail: r.contactEmail ?? "", country: r.country ?? "", region: r.region ?? "",
    taxId: r.taxId ?? "", currency: r.currency ?? "", timezone: r.timezone ?? "", language: r.language ?? "", taxMode: r.taxMode ?? "", invoicePrefix: r.invoicePrefix ?? "",
  };
};

export const saveGeneralSettings = async (db: Db, tenantId: string, g: GeneralSettings): Promise<void> => {
  const values = {
    businessName: nullIfEmpty(g.businessName), legalName: nullIfEmpty(g.legalName), contactEmail: nullIfEmpty(g.contactEmail), country: nullIfEmpty(g.country),
    region: nullIfEmpty(g.region), taxId: nullIfEmpty(g.taxId), currency: nullIfEmpty(g.currency), timezone: nullIfEmpty(g.timezone), language: nullIfEmpty(g.language),
    taxMode: g.taxMode === "" ? null : g.taxMode, invoicePrefix: nullIfEmpty(g.invoicePrefix),
  };
  await scoped(db, { tenantId }).insert(tenantSettings, values).onDuplicateKeyUpdate({ set: values });
};

export const getLegalSettings = async (db: Db, tenantId: string): Promise<LegalSettings> => {
  const [r] = await scoped(db, { tenantId }).select(tenantSettings).limit(1);
  const stored = ((r?.extra ?? {}) as { legal?: Partial<LegalSettings> }).legal ?? {};
  return {
    consentText: typeof stored.consentText === "string" && stored.consentText.trim() ? stored.consentText : DEFAULT_LEGAL.consentText,
    privacyUrl: typeof stored.privacyUrl === "string" ? stored.privacyUrl : "",
    termsUrl: typeof stored.termsUrl === "string" ? stored.termsUrl : "",
  };
};

/** Saves the legal block inside `extra` and keeps whatever else is stored there. */
export const saveLegalSettings = async (db: Db, tenantId: string, l: LegalSettings): Promise<void> => {
  const [r] = await scoped(db, { tenantId }).select(tenantSettings).limit(1);
  const extra = { ...((r?.extra ?? {}) as Record<string, unknown>), legal: l };
  await scoped(db, { tenantId }).insert(tenantSettings, { extra }).onDuplicateKeyUpdate({ set: { extra } });
};

/** The addresses that open this site. Read only for now. */
export const listDomains = async (db: Db, tenantId: string): Promise<{ host: string; verified: boolean }[]> =>
  (await scoped(db, { tenantId }).select(tenantDomains)).map((d) => ({ host: d.host, verified: d.verifiedAt !== null }));
