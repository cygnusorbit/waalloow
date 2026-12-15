import type { MySql2Database } from "drizzle-orm/mysql2";
import { getTenantConfig, setTenantConfig } from "../config/tenant-config.ts";
import { getPlatformTenantId } from "../tenancy/platform.ts";
import { withSuppression } from "./suppression.ts";
import { createGmailMailer, getGoogleSettings, isGoogleConnected } from "./google.ts";
import { createMailer, smtpFromEnv, type Mail, type Mailer, type SmtpConfig } from "./send.ts";

type Db = MySql2Database<Record<string, unknown>>;

/** The tenant_config namespace for mailbox settings. It is a secret namespace, so the value is encrypted at rest. */
const NAMESPACE = "email";

/** What the Master saves on the "SMTP and sender" page. */
export type EmailSettings = { host: string; port: number; secure: boolean; user: string; pass: string; fromName: string; fromAddress: string };

/** Where the settings in use come from. */
export type EmailSource = "google" | "saved" | "platform-google" | "platform" | "environment" | "none";

/** Saved settings of one tenant, or null when nothing usable is saved (or the saved value cannot be decrypted). */
export const getEmailSettings = async (db: Db, tenantId: string, key: Buffer): Promise<EmailSettings | null> => {
  try {
    const v = await getTenantConfig<Partial<EmailSettings>>(db, tenantId, NAMESPACE, key);
    if (!v || typeof v.host !== "string" || !v.host) return null;
    return { host: v.host, port: Number(v.port) || 587, secure: v.secure === true, user: v.user ?? "", pass: v.pass ?? "", fromName: v.fromName ?? "", fromAddress: v.fromAddress ?? "" };
  } catch (e) {
    console.error("[email] saved settings could not be read:", e instanceof Error ? e.message : e);
    return null;
  }
};

export const saveEmailSettings = (db: Db, tenantId: string, value: EmailSettings, key: Buffer): Promise<void> => setTenantConfig(db, tenantId, NAMESPACE, value, key);

/** "Shop <me@example.com>", or just the address when there is no name. Characters that could break the header are dropped. */
export const formatSender = (name: string, address: string): string => {
  const clean = name.replace(/[<>"\r\n]/g, "").trim();
  return clean ? `${clean} <${address}>` : address;
};

export const toSmtpConfig = (s: EmailSettings): SmtpConfig => ({
  host: s.host,
  port: s.port,
  secure: s.secure,
  user: s.user || undefined,
  pass: s.pass || undefined,
  from: formatSender(s.fromName, s.fromAddress),
});

export type EmailInput = { host: string; port: string; user: string; fromName: string; fromAddress: string };

/** Checks what the Master typed. Throws an Error whose message is safe to show. */
export const validateEmailInput = (raw: EmailInput): { host: string; port: number; user: string; fromName: string; fromAddress: string } => {
  const host = raw.host.trim();
  if (!/^[A-Za-z0-9]([A-Za-z0-9.-]{0,189}[A-Za-z0-9])?$/.test(host)) throw new Error("Host must be a server name such as smtp.gmail.com.");
  const port = Number(raw.port.trim());
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error("Port must be a number from 1 to 65535.");
  const user = raw.user.trim();
  if (user.length > 191 || /[\r\n]/.test(user)) throw new Error("The username is not valid.");
  const fromAddress = raw.fromAddress.trim();
  if (fromAddress.length > 191 || !/^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]{2,}$/.test(fromAddress)) throw new Error("Enter a valid sender address.");
  const fromName = raw.fromName.replace(/[<>"\r\n]/g, "").trim().slice(0, 80);
  return { host, port, user, fromName, fromAddress };
};

/**
 * Which mailbox to send with: this tenant's saved settings, then the platform's saved settings, then the SMTP_* environment
 * variables (plan section 3a, item 10). `platformTenantId` is looked up when not given.
 */
export const resolveSmtpWithSource = async (
  db: Db,
  tenantId: string | null,
  key: Buffer,
  opts: { env?: Record<string, string | undefined>; platformTenantId?: string | null } = {},
): Promise<{ config: SmtpConfig | null; source: EmailSource }> => {
  if (tenantId) {
    const own = await getEmailSettings(db, tenantId, key);
    if (own) return { config: toSmtpConfig(own), source: "saved" };
  }
  const platformId = opts.platformTenantId === undefined ? await getPlatformTenantId(db) : opts.platformTenantId;
  if (platformId && platformId !== tenantId) {
    const platform = await getEmailSettings(db, platformId, key);
    if (platform) return { config: toSmtpConfig(platform), source: "platform" };
  }
  const fromEnv = smtpFromEnv(opts.env ?? process.env);
  return fromEnv ? { config: fromEnv, source: "environment" } : { config: null, source: "none" };
};

/**
 * The mailer to send with. At each level (this tenant, then the platform) a connected Gmail account wins over saved SMTP settings;
 * the SMTP_* environment variables come last.
 */
const resolveRaw = async (
  db: Db,
  tenantId: string | null,
  key: Buffer,
  opts: { env?: Record<string, string | undefined>; platformTenantId?: string | null; fetch?: (input: string | URL, init?: RequestInit) => Promise<Response> } = {},
): Promise<{ mailer: Mailer | null; source: EmailSource }> => {
  const platformId = opts.platformTenantId === undefined ? await getPlatformTenantId(db) : opts.platformTenantId;
  const levels: { id: string | null; google: EmailSource; smtp: EmailSource }[] = [
    { id: tenantId, google: "google", smtp: "saved" },
    { id: platformId && platformId !== tenantId ? platformId : null, google: "platform-google", smtp: "platform" },
  ];
  for (const level of levels) {
    if (!level.id) continue;
    const smtp = await getEmailSettings(db, level.id, key);
    const google = await getGoogleSettings(db, level.id, key);
    if (isGoogleConnected(google)) {
      const from = formatSender(smtp?.fromName ?? "", google.address);
      return { mailer: createGmailMailer({ settings: google, from, fetchFn: opts.fetch }), source: level.google };
    }
    if (smtp) return { mailer: createMailer(toSmtpConfig(smtp)), source: level.smtp };
  }
  const fromEnv = smtpFromEnv(opts.env ?? process.env);
  return fromEnv ? { mailer: createMailer(fromEnv), source: "environment" } : { mailer: null, source: "none" };
};

/** The mailer to send with, wrapped so suppressed addresses are skipped and permanent bounces are recorded for that tenant. */
export const resolveMailerWithSource = async (db: Db, tenantId: string | null, key: Buffer, opts: Parameters<typeof resolveRaw>[3] = {}): Promise<{ mailer: Mailer | null; source: EmailSource }> => {
  const r = await resolveRaw(db, tenantId, key, opts);
  return r.mailer && tenantId ? { mailer: withSuppression(r.mailer, db, tenantId), source: r.source } : r;
};

export const resolveMailer = async (db: Db, tenantId: string | null, key: Buffer): Promise<Mailer | null> => (await resolveMailerWithSource(db, tenantId, key)).mailer;

/** The message sent to the Master to prove the mailbox works. */
export const composeTestEmail = (to: string): Mail => ({
  to,
  subject: "WaallooW test email",
  text: "This is a test from the SMTP and sender page. If you can read it, sign-up links and delivery emails will work.\n",
  html: "<p>This is a test from the SMTP and sender page. If you can read it, sign-up links and delivery emails will work.</p>",
});

/** Sends one message to check the mailbox works. Never throws; the message is safe to show (no password in it). */
export const sendTestEmail = async (config: SmtpConfig, to: string): Promise<{ ok: boolean; message: string }> => {
  try {
    await createMailer(config).send(composeTestEmail(to));
    return { ok: true, message: `Test email sent to ${to}. Check the inbox, and the spam folder.` };
  } catch (e) {
    const reason = e instanceof Error ? e.message : String(e);
    return { ok: false, message: `The test email failed: ${reason.slice(0, 200)}` };
  }
};
