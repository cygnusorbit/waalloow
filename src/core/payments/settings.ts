import { randomUUID } from "node:crypto";
import { and, eq } from "drizzle-orm";
import type { MySql2Database } from "drizzle-orm/mysql2";
import { decryptSecret, encryptSecret } from "../crypto/secrets.ts";
import { paymentGateways } from "../db/schema.ts";

type Db = MySql2Database<Record<string, unknown>>;
export type GatewaySettings = { enabled: boolean; mode: "test" | "live"; config: Record<string, unknown> };

export const getGatewaySettings = async (db: Db, tenantId: string, provider: string, key: Buffer): Promise<GatewaySettings | null> => {
  const [row] = await db.select().from(paymentGateways).where(and(eq(paymentGateways.tenantId, tenantId), eq(paymentGateways.provider, provider))).limit(1);
  if (!row) return null;
  const config = row.configEnc ? (JSON.parse(decryptSecret(row.configEnc, key)) as Record<string, unknown>) : {};
  return { enabled: row.enabled, mode: row.mode, config };
};

export const saveGatewaySettings = async (db: Db, tenantId: string, provider: string, value: GatewaySettings, key: Buffer) => {
  const configEnc = encryptSecret(JSON.stringify(value.config), key);
  const [row] = await db.select({ id: paymentGateways.id }).from(paymentGateways).where(and(eq(paymentGateways.tenantId, tenantId), eq(paymentGateways.provider, provider))).limit(1);
  if (row) await db.update(paymentGateways).set({ enabled: value.enabled, mode: value.mode, configEnc }).where(and(eq(paymentGateways.id, row.id), eq(paymentGateways.tenantId, tenantId)));
  else await db.insert(paymentGateways).values({ id: randomUUID(), tenantId, provider, enabled: value.enabled, mode: value.mode, configEnc });
};
