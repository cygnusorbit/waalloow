import { createHmac, randomBytes, randomUUID } from "node:crypto";
import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
import { and, desc, eq, lte } from "drizzle-orm";
import type { MySql2Database } from "drizzle-orm/mysql2";
import { decryptSecret, encryptSecret } from "../crypto/secrets.ts";
import { webhookDeliveries, webhookEndpoints } from "../db/schema.ts";
import { scoped } from "../db/scoped.ts";

type Db = MySql2Database<Record<string, unknown>>;

export class WebhookError extends Error {}

export const WEBHOOK_EVENTS = {
  "backdrop.created": "A backdrop sample was created",
  "order.paid": "An order was paid",
  "plan.changed": "A customer's plan changed",
} as const;
export type WebhookEvent = keyof typeof WEBHOOK_EVENTS;
export const EVENT_KEYS = Object.keys(WEBHOOK_EVENTS) as WebhookEvent[];

/** Minutes to wait after failed attempt 1, 2, 3, 4. After the fifth failure the delivery is marked failed. */
export const RETRY_MINUTES = [1, 5, 30, 120];
export const MAX_ATTEMPTS = RETRY_MINUTES.length + 1;
const TIMEOUT_MS = 5000;

const isPrivateIp = (ip: string): boolean => {
  const v = isIP(ip);
  if (v === 4) {
    const [a = 0, b = 0] = ip.split(".").map(Number);
    return a === 10 || a === 127 || a === 0 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127) || a >= 224;
  }
  if (v === 6) {
    const x = ip.toLowerCase();
    if (x === "::1" || x === "::") return true;
    if (x.startsWith("::ffff:")) return isPrivateIp(x.slice(7));
    return /^(fc|fd|fe[89ab])/.test(x);
  }
  return true;
};

/** Checks the address a Master typed. Only https, no login in the address, no local or private host names or numbers. */
export const validateWebhookUrl = (raw: string): string => {
  let u: URL;
  try {
    u = new URL(raw.trim());
  } catch {
    throw new WebhookError("Enter a full address that starts with https://");
  }
  if (u.protocol !== "https:") throw new WebhookError("The endpoint address must start with https://");
  if (u.username || u.password) throw new WebhookError("The address cannot contain a user name or password.");
  const host = u.hostname.toLowerCase();
  if (host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local") || host.endsWith(".internal") || (isIP(host.replace(/^\[|\]$/g, "")) && isPrivateIp(host.replace(/^\[|\]$/g, "")))) {
    throw new WebhookError("That address points to a private or local place, which is not allowed.");
  }
  if (u.href.length > 500) throw new WebhookError("The address is too long.");
  return u.href;
};

/** At send time the host name is looked up again: a name that now points at a private address is refused. */
export type Resolver = (host: string) => Promise<string[]>;
export const defaultResolver: Resolver = async (host) => (await lookup(host, { all: true })).map((a) => a.address);

export const sign = (secret: string, timestamp: number, body: string): string => `t=${timestamp},v1=${createHmac("sha256", secret).update(`${timestamp}.${body}`).digest("hex")}`;

export const addEndpoint = async (db: Db, tenantId: string, input: { url: string; events: string[] }, key: Buffer): Promise<{ id: string; secret: string }> => {
  const url = validateWebhookUrl(input.url);
  const events = EVENT_KEYS.filter((e) => input.events.includes(e));
  if (events.length === 0) throw new WebhookError("Choose at least one event.");
  const existing = await scoped(db, { tenantId }).select(webhookEndpoints);
  if (existing.length >= 20) throw new WebhookError("You can have up to 20 endpoints.");
  const secret = `whsec_${randomBytes(24).toString("base64url")}`;
  const id = randomUUID();
  await scoped(db, { tenantId }).insert(webhookEndpoints, { id, url, events: events.join(","), secret: encryptSecret(secret, key) });
  return { id, secret };
};

export const listEndpoints = (db: Db, tenantId: string) => scoped(db, { tenantId }).select(webhookEndpoints);
export const setEndpointActive = async (db: Db, tenantId: string, id: string, active: boolean) => {
  await scoped(db, { tenantId }).update(webhookEndpoints, { active }, eq(webhookEndpoints.id, id));
};
export const removeEndpoint = async (db: Db, tenantId: string, id: string) => {
  await scoped(db, { tenantId }).remove(webhookDeliveries, eq(webhookDeliveries.endpointId, id));
  await scoped(db, { tenantId }).remove(webhookEndpoints, eq(webhookEndpoints.id, id));
};
export const listDeliveries = (db: Db, tenantId: string, limit = 50) => scoped(db, { tenantId }).select(webhookDeliveries).orderBy(desc(webhookDeliveries.createdAt)).limit(limit);

export type Fetcher = (url: string, init: { method: string; headers: Record<string, string>; body: string; signal: AbortSignal; redirect: "manual" }) => Promise<{ status: number }>;

/** Tries one delivery now. A 2xx answer is success. Anything else (or no answer) schedules the next attempt, or ends it after the last. */
export const attemptDelivery = async (
  db: Db,
  tenantId: string,
  deliveryId: string,
  key: Buffer,
  deps: { fetcher?: Fetcher; resolver?: Resolver; now?: Date } = {},
): Promise<"ok" | "retry" | "failed" | "skipped"> => {
  const s = scoped(db, { tenantId });
  const [d] = await s.select(webhookDeliveries, and(eq(webhookDeliveries.id, deliveryId), eq(webhookDeliveries.status, "pending")));
  if (!d) return "skipped";
  const [ep] = await s.select(webhookEndpoints, eq(webhookEndpoints.id, d.endpointId));
  const now = deps.now ?? new Date();
  const finish = async (status: "ok" | "pending" | "failed", extra: { lastStatus?: number | null; lastError?: string | null }) => {
    const attempts = d.attempts + 1;
    const wait = RETRY_MINUTES[attempts - 1];
    const next = status === "pending" && wait !== undefined ? new Date(now.getTime() + wait * 60_000) : d.nextAttemptAt;
    const final = status === "pending" && wait === undefined ? "failed" : status;
    await s.update(webhookDeliveries, { status: final, attempts, nextAttemptAt: next, lastStatus: extra.lastStatus ?? null, lastError: extra.lastError ?? null }, eq(webhookDeliveries.id, d.id));
    return final === "ok" ? ("ok" as const) : final === "failed" ? ("failed" as const) : ("retry" as const);
  };
  if (!ep || !ep.active) return finish("failed", { lastError: "The endpoint was removed or turned off." });
  try {
    const url = new URL(ep.url);
    const addresses = await (deps.resolver ?? defaultResolver)(url.hostname);
    if (addresses.length === 0 || addresses.some(isPrivateIp)) return finish("pending", { lastError: "The host points to a private address." });
    const body = d.payload;
    const ts = Math.floor(now.getTime() / 1000);
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
    try {
      const res = await (deps.fetcher ?? ((u, i) => fetch(u, i)))(ep.url, {
        method: "POST",
        headers: { "Content-Type": "application/json", "User-Agent": "WaallooW-Webhooks/1", "X-Webhook-Event": d.event, "X-Webhook-Id": d.id, "X-Webhook-Signature": sign(decryptSecret(ep.secret, key), ts, body) },
        body,
        signal: ctrl.signal,
        redirect: "manual",
      });
      return res.status >= 200 && res.status < 300 ? finish("ok", { lastStatus: res.status }) : finish("pending", { lastStatus: res.status, lastError: `The endpoint answered ${res.status}.` });
    } finally {
      clearTimeout(timer);
    }
  } catch (e) {
    return finish("pending", { lastError: (e instanceof Error ? e.message : "Delivery failed").slice(0, 190) });
  }
};

/**
 * Records an event for every active endpoint that listens to it, then tries each delivery once right away.
 * Never throws: a webhook problem must not break the sale or the backdrop that caused the event.
 */
export const emitEvent = async (db: Db, tenantId: string, event: WebhookEvent, data: Record<string, unknown>, key: Buffer, deps: { fetcher?: Fetcher; resolver?: Resolver } = {}): Promise<void> => {
  try {
    const endpoints = (await listEndpoints(db, tenantId)).filter((e) => e.active && e.events.split(",").includes(event));
    for (const ep of endpoints) {
      const id = randomUUID();
      const payload = JSON.stringify({ id, event, createdAt: new Date().toISOString(), data });
      await scoped(db, { tenantId }).insert(webhookDeliveries, { id, endpointId: ep.id, event, payload });
      await attemptDelivery(db, tenantId, id, key, deps);
    }
  } catch (e) {
    console.error("[webhooks] could not record the event:", e instanceof Error ? e.message : e);
  }
};

/** Retries every delivery that is due for one tenant. Used by the job runner. */
export const deliverDue = async (db: Db, tenantId: string, key: Buffer, deps: { fetcher?: Fetcher; resolver?: Resolver; now?: Date } = {}): Promise<number> => {
  const now = deps.now ?? new Date();
  const due = await scoped(db, { tenantId }).select(webhookDeliveries, and(eq(webhookDeliveries.status, "pending"), lte(webhookDeliveries.nextAttemptAt, now))).limit(50);
  for (const d of due) await attemptDelivery(db, tenantId, d.id, key, { ...deps, now });
  return due.length;
};
