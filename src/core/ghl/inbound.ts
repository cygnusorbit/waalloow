import { createHmac, randomBytes, randomUUID, timingSafeEqual } from "node:crypto";
import { desc, eq } from "drizzle-orm";
import type { MySql2Database } from "drizzle-orm/mysql2";
import { getTenantConfig, setTenantConfig } from "../config/tenant-config.ts";
import { ghlInboundEvents } from "../db/schema.ts";
import { scoped } from "../db/scoped.ts";
import { addSuppression, normalizeEmail } from "../email/suppression.ts";
import { optOut } from "../email/optins.ts";

type Db = MySql2Database<Record<string, unknown>>;
export class InboundError extends Error {}

/** Settings live in the encrypted namespace "ghl:inbound" (every "ghl:" namespace holds secrets). */
const NAMESPACE = "ghl:inbound";
export const SIGNATURE_HEADER = "x-waalloow-signature";
export const MAX_BODY = 20_000;

export const hasInboundSecret = async (db: Db, tenantId: string, key: Buffer): Promise<boolean> => Boolean((await getTenantConfig<{ secret?: string }>(db, tenantId, NAMESPACE, key))?.secret);

/** Makes a new secret, stores it encrypted and returns it once. */
export const createInboundSecret = async (db: Db, tenantId: string, key: Buffer): Promise<string> => {
  const secret = `ghlin_${randomBytes(24).toString("base64url")}`;
  await setTenantConfig(db, tenantId, NAMESPACE, { secret }, key);
  return secret;
};

export const signBody = (secret: string, body: string): string => `sha256=${createHmac("sha256", secret).update(body).digest("hex")}`;

export const verifySignature = async (db: Db, tenantId: string, key: Buffer, body: string, header: string | null): Promise<boolean> => {
  const secret = (await getTenantConfig<{ secret?: string }>(db, tenantId, NAMESPACE, key))?.secret;
  if (!secret || !header) return false;
  const want = Buffer.from(signBody(secret, body));
  const got = Buffer.from(header.trim());
  return want.length === got.length && timingSafeEqual(want, got);
};

export type InboundResult = { result: "unsubscribed" | "needs_review" | "ignored" | "duplicate" | "invalid" };

const text = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

/**
 * One inbound webhook. The body is a small JSON contract: { "webhookId", "type", "email", "dnd" }.
 * - ContactDndUpdate with dnd true, or Unsubscribe: the address goes on the marketing opt-out and the suppression list.
 * - ContactDelete: logged as "needs_review" for the Master. Nothing is deleted from a webhook.
 * - Anything else is logged and ignored. The same webhookId is only handled once.
 */
export const handleInbound = async (db: Db, tenantId: string, body: unknown): Promise<InboundResult> => {
  const b = (body && typeof body === "object" ? body : {}) as Record<string, unknown>;
  const webhookId = text(b.webhookId ?? b.id, 100);
  const type = text(b.type, 60);
  if (!webhookId || !type) return { result: "invalid" };
  const s = scoped(db, { tenantId });
  const log = async (result: InboundResult["result"]): Promise<boolean> => {
    try {
      await s.insert(ghlInboundEvents, { id: randomUUID(), webhookId, type, result });
      return true;
    } catch (e) {
      const err = e as { code?: string; errno?: number; cause?: { code?: string } };
      if (err?.code === "ER_DUP_ENTRY" || err?.errno === 1062 || err?.cause?.code === "ER_DUP_ENTRY") return false;
      throw e;
    }
  };
  const kind: InboundResult["result"] = type === "Unsubscribe" || (type === "ContactDndUpdate" && b.dnd === true) ? "unsubscribed" : type === "ContactDelete" ? "needs_review" : "ignored";
  let clean = "";
  if (kind === "unsubscribed") {
    try {
      clean = normalizeEmail(text(b.email, 191));
    } catch {
      return { result: "invalid" };
    }
  }
  // Claim the id first, so two deliveries at once cannot both act.
  if (!(await log(kind))) return { result: "duplicate" };
  if (kind === "unsubscribed") {
    await optOut(db, tenantId, clean);
    await addSuppression(db, tenantId, { email: clean, reason: "manual", note: "GoHighLevel unsubscribe or do-not-disturb" });
  }
  return { result: kind };
};

export const listInbound = (db: Db, tenantId: string, limit = 50) => scoped(db, { tenantId }).select(ghlInboundEvents).orderBy(desc(ghlInboundEvents.createdAt)).limit(limit);
export const countNeedsReview = async (db: Db, tenantId: string): Promise<number> => (await scoped(db, { tenantId }).select(ghlInboundEvents, eq(ghlInboundEvents.result, "needs_review")).limit(1000)).length;
