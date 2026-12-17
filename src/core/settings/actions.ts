"use server";
import { revalidatePath } from "next/cache";
import { requireMaster } from "../auth/require-master.tsx";
import { getRequestTenant } from "../auth/request-context.ts";
import { writeAudit } from "../audit/log.ts";
import { parseSecretsKey } from "../crypto/secrets.ts";
import { getDb } from "../db/client.ts";
import { getCaptchaSettings, saveCaptchaSettings, validateCaptcha } from "./captcha.ts";
import { saveLimits, validateLimits } from "./limits.ts";
import { saveGeneralSettings, saveLegalSettings, SettingsError, validateGeneral, validateLegal, type GeneralSettings, type LegalSettings } from "./platform-settings.ts";
import { saveMoneyFormat, validateMoneyFormat } from "./money-format.ts";

export type PlatformFormState = { error?: string; saved?: boolean } | undefined;

const text = (form: FormData, name: string) => String(form.get(name) ?? "");
const PAGE = "/admin/platform-settings";

/** Runs one save: Master only, validation errors shown on the form, every save in the audit log (never with secrets). */
async function run(form: FormData, action: string, save: (ctx: { tenantId: string; db: ReturnType<typeof getDb>; key: Buffer }) => Promise<Record<string, unknown>>): Promise<PlatformFormState> {
  const session = await requireMaster();
  const { tenant } = await getRequestTenant();
  const db = getDb();
  const key = parseSecretsKey(process.env.SECRETS_KEY);
  try {
    const detail = await save({ tenantId: tenant.id, db, key });
    await writeAudit(db, tenant.id, { actorId: session.user.id, action, target: "platform-settings", detail });
  } catch (e) {
    if (e instanceof SettingsError) return { error: e.message };
    throw e;
  }
  revalidatePath(PAGE);
  void form;
  return { saved: true };
}

export async function saveGeneralAction(_p: PlatformFormState, form: FormData): Promise<PlatformFormState> {
  return run(form, "settings.general.save", async ({ tenantId, db }) => {
    const raw = Object.fromEntries((["businessName", "legalName", "contactEmail", "country", "region", "taxId", "currency", "timezone", "language", "taxMode", "invoicePrefix"] as (keyof GeneralSettings)[]).map((k) => [k, text(form, k)])) as Record<keyof GeneralSettings, string>;
    const g = validateGeneral(raw);
    const money = validateMoneyFormat({ symbol: text(form, "currencySymbol"), decimals: text(form, "decimalPlaces") });
    await saveGeneralSettings(db, tenantId, g);
    await saveMoneyFormat(db, tenantId, money);
    return { fields: [...Object.entries(g).filter(([, v]) => v !== "").map(([k]) => k), "currencySymbol", "decimalPlaces"] };
  });
}

export async function saveLegalAction(_p: PlatformFormState, form: FormData): Promise<PlatformFormState> {
  return run(form, "settings.legal.save", async ({ tenantId, db }) => {
    const l = validateLegal({ consentText: text(form, "consentText"), privacyUrl: text(form, "privacyUrl"), termsUrl: text(form, "termsUrl") } satisfies Record<keyof LegalSettings, string>);
    await saveLegalSettings(db, tenantId, l);
    return { privacyUrl: l.privacyUrl, termsUrl: l.termsUrl, consentLength: l.consentText.length };
  });
}

export async function saveLimitsAction(_p: PlatformFormState, form: FormData): Promise<PlatformFormState> {
  return run(form, "settings.limits.save", async ({ tenantId, db, key }) => {
    const limits = validateLimits({
      signupPerEmailPerHour: text(form, "signupPerEmailPerHour"),
      signupPerIpPerHour: text(form, "signupPerIpPerHour"),
      scanPerIpPerMinute: text(form, "scanPerIpPerMinute"),
      scanPerUserPerMinute: text(form, "scanPerUserPerMinute"),
    });
    await saveLimits(db, tenantId, limits, key);
    return { ...limits };
  });
}

export async function saveCaptchaAction(_p: PlatformFormState, form: FormData): Promise<PlatformFormState> {
  return run(form, "settings.captcha.save", async ({ tenantId, db, key }) => {
    const saved = await getCaptchaSettings(db, tenantId, key);
    const s = validateCaptcha({ provider: text(form, "provider"), siteKey: text(form, "siteKey"), secretKey: text(form, "secretKey") }, saved);
    await saveCaptchaSettings(db, tenantId, s, key);
    return { provider: s.provider, hasSecret: s.secretKey !== "" };
  });
}
