import { randomBytes, timingSafeEqual } from "node:crypto";
import nodemailer from "nodemailer";
import type { MySql2Database } from "drizzle-orm/mysql2";
import { getTenantConfig, setTenantConfig } from "../config/tenant-config.ts";
import type { Mailer } from "./send.ts";

type Db = MySql2Database<Record<string, unknown>>;
type FetchFn = (input: string | URL, init?: RequestInit) => Promise<Response>;

/** The tenant_config namespace for the Gmail connection. It is a secret namespace, so the value is encrypted at rest. */
const NAMESPACE = "email_google";
/** Only what is needed: send mail, and read the address of the account that signed in. */
export const GOOGLE_SCOPES = ["openid", "email", "https://www.googleapis.com/auth/gmail.send"];
export const STATE_COOKIE = "smtp_oauth_state";

const AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth";
const TOKEN_URL = "https://oauth2.googleapis.com/token";
const REVOKE_URL = "https://oauth2.googleapis.com/revoke";
const USERINFO_URL = "https://openidconnect.googleapis.com/v1/userinfo";
const SEND_URL = "https://gmail.googleapis.com/gmail/v1/users/me/messages/send";

/** clientId and clientSecret come from the Master's Google Cloud OAuth client; refreshToken and address appear once connected. */
export type GoogleMailSettings = { clientId: string; clientSecret: string; refreshToken: string; address: string };

export const isGoogleConnected = (s: GoogleMailSettings | null): s is GoogleMailSettings => Boolean(s && s.refreshToken && s.address);

export const getGoogleSettings = async (db: Db, tenantId: string, key: Buffer): Promise<GoogleMailSettings | null> => {
  try {
    const v = await getTenantConfig<Partial<GoogleMailSettings>>(db, tenantId, NAMESPACE, key);
    if (!v || !v.clientId || !v.clientSecret) return null;
    return { clientId: v.clientId, clientSecret: v.clientSecret, refreshToken: v.refreshToken ?? "", address: v.address ?? "" };
  } catch (e) {
    console.error("[email] saved Gmail settings could not be read:", e instanceof Error ? e.message : e);
    return null;
  }
};

export const saveGoogleSettings = (db: Db, tenantId: string, value: GoogleMailSettings, key: Buffer): Promise<void> => setTenantConfig(db, tenantId, NAMESPACE, value, key);

/** The address the Master adds in Google Cloud as the authorised redirect. */
export const oauthRedirectUri = (origin: string): string => `${origin.replace(/\/$/, "")}/admin/smtp-sender/callback`;

export const buildAuthUrl = (args: { clientId: string; redirectUri: string; state: string }): string => {
  const u = new URL(AUTH_URL);
  u.searchParams.set("client_id", args.clientId);
  u.searchParams.set("redirect_uri", args.redirectUri);
  u.searchParams.set("response_type", "code");
  u.searchParams.set("scope", GOOGLE_SCOPES.join(" "));
  u.searchParams.set("access_type", "offline");
  u.searchParams.set("prompt", "consent");
  u.searchParams.set("state", args.state);
  return u.toString();
};

export const newOAuthState = (): string => randomBytes(24).toString("hex");

export const statesMatch = (a: string | null | undefined, b: string | null | undefined): boolean => {
  if (!a || !b) return false;
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
};

type TokenBody = { access_token?: string; refresh_token?: string; expires_in?: number; error?: string; error_description?: string };

const tokenRequest = async (fetchFn: FetchFn, params: Record<string, string>): Promise<TokenBody & { access_token: string }> => {
  const res = await fetchFn(TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams(params),
    signal: AbortSignal.timeout(10_000),
  });
  const body = (await res.json().catch(() => ({}))) as TokenBody;
  if (!res.ok || !body.access_token) throw new Error(`Google sign-in failed (${res.status}): ${body.error_description ?? body.error ?? "no access token"}`.slice(0, 200));
  return body as TokenBody & { access_token: string };
};

/** Trades the one-time code from Google's redirect for tokens. Throws when Google gives no refresh token. */
export const exchangeCode = async (
  args: { clientId: string; clientSecret: string; code: string; redirectUri: string },
  fetchFn: FetchFn = fetch,
): Promise<{ accessToken: string; refreshToken: string }> => {
  const body = await tokenRequest(fetchFn, {
    client_id: args.clientId,
    client_secret: args.clientSecret,
    code: args.code,
    redirect_uri: args.redirectUri,
    grant_type: "authorization_code",
  });
  if (!body.refresh_token) throw new Error("Google did not return a refresh token. Remove WaallooW from your Google account's third-party access, then connect again.");
  return { accessToken: body.access_token, refreshToken: body.refresh_token };
};

export const fetchGoogleAddress = async (accessToken: string, fetchFn: FetchFn = fetch): Promise<string> => {
  const res = await fetchFn(USERINFO_URL, { headers: { Authorization: `Bearer ${accessToken}` }, signal: AbortSignal.timeout(10_000) });
  const body = (await res.json().catch(() => ({}))) as { email?: string };
  if (!res.ok || !body.email) throw new Error(`Could not read the Gmail address (${res.status}).`);
  return body.email;
};

/** Tells Google to drop the permission. The caller decides what to do when this throws. */
export const revokeGoogleToken = async (token: string, fetchFn: FetchFn = fetch): Promise<void> => {
  const res = await fetchFn(REVOKE_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ token }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new Error(`Google did not revoke the permission (${res.status}).`);
};

/** Sends through the Gmail API. `from` must be the connected address (a display name may be added). */
export const createGmailMailer = (args: { settings: GoogleMailSettings; from: string; fetchFn?: FetchFn; now?: () => number }): Mailer => {
  const fetchFn = args.fetchFn ?? fetch;
  const now = args.now ?? Date.now;
  const { clientId, clientSecret, refreshToken } = args.settings;
  let cached: { token: string; expiresAt: number } | null = null;
  const raw = nodemailer.createTransport({ streamTransport: true, buffer: true, newline: "unix" });

  const accessToken = async (): Promise<string> => {
    if (cached && cached.expiresAt > now() + 60_000) return cached.token;
    const body = await tokenRequest(fetchFn, { client_id: clientId, client_secret: clientSecret, refresh_token: refreshToken, grant_type: "refresh_token" });
    cached = { token: body.access_token, expiresAt: now() + (body.expires_in ?? 3600) * 1000 };
    return cached.token;
  };

  return {
    async send(mail) {
      const info = await raw.sendMail({ from: args.from, to: mail.to, subject: mail.subject, text: mail.text, html: mail.html, headers: mail.headers });
      const message = info.message as Buffer;
      const res = await fetchFn(SEND_URL, {
        method: "POST",
        headers: { Authorization: `Bearer ${await accessToken()}`, "Content-Type": "application/json" },
        body: JSON.stringify({ raw: message.toString("base64url") }),
        signal: AbortSignal.timeout(15_000),
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: { message?: string } };
        throw new Error(`Gmail refused the message (${res.status}): ${body.error?.message ?? "no detail"}`.slice(0, 200));
      }
    },
  };
};
