import type { MySql2Database } from "drizzle-orm/mysql2";
import { getTenantConfig, setTenantConfig } from "../config/tenant-config.ts";
import { SettingsError } from "./platform-settings.ts";

type Db = MySql2Database<Record<string, unknown>>;

export const CAPTCHA_PROVIDERS = ["none", "turnstile", "hcaptcha", "recaptcha"] as const;
export type CaptchaProvider = (typeof CAPTCHA_PROVIDERS)[number];
export const CAPTCHA_LABELS: Record<CaptchaProvider, string> = { none: "None", turnstile: "Cloudflare Turnstile", hcaptcha: "hCaptcha", recaptcha: "Google reCAPTCHA" };

export type CaptchaSettings = { provider: CaptchaProvider; siteKey: string; secretKey: string };
export const EMPTY_CAPTCHA: CaptchaSettings = { provider: "none", siteKey: "", secretKey: "" };

/** The secret key is write-only: a blank one keeps the saved one. */
export const validateCaptcha = (raw: { provider: string; siteKey: string; secretKey: string }, saved: CaptchaSettings | null): CaptchaSettings => {
  if (!(CAPTCHA_PROVIDERS as readonly string[]).includes(raw.provider)) throw new SettingsError("Choose one of the CAPTCHA providers.");
  const provider = raw.provider as CaptchaProvider;
  if (provider === "none") return { provider, siteKey: "", secretKey: "" };
  const siteKey = raw.siteKey.trim();
  const secretKey = raw.secretKey.trim() || (saved?.provider === provider ? saved.secretKey : "");
  if (!siteKey) throw new SettingsError("Enter the site key.");
  if (!secretKey) throw new SettingsError("Enter the secret key.");
  if (siteKey.length > 255 || secretKey.length > 255) throw new SettingsError("The keys can be at most 255 characters.");
  return { provider, siteKey, secretKey };
};

export const getCaptchaSettings = async (db: Db, tenantId: string, key: Buffer): Promise<CaptchaSettings | null> =>
  getTenantConfig<CaptchaSettings>(db, tenantId, "captcha", key);

export const saveCaptchaSettings = (db: Db, tenantId: string, s: CaptchaSettings, key: Buffer) => setTenantConfig(db, tenantId, "captcha", s, key);
