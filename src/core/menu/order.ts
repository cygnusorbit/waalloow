import { and, eq } from "drizzle-orm";
import type { MySql2Database } from "drizzle-orm/mysql2";
import { randomUUID } from "node:crypto";
import { menuOrder } from "../db/schema.ts";
import type { Surface } from "../modules/types.ts";

type Db = MySql2Database<Record<string, unknown>>;

/**
 * Saves a new order for one surface. Only keys that really exist are accepted,
 * so a forged request cannot add junk rows. Replaces the whole saved order for that surface.
 */
export const saveMenuOrder = async (db: Db, args: { tenantId: string; surface: Surface; keys: string[]; knownKeys: string[] }) => {
  const known = new Set(args.knownKeys);
  const seen = new Set<string>();
  for (const k of args.keys) {
    if (!known.has(k)) throw new Error(`Unknown menu item: ${k}`);
    if (seen.has(k)) throw new Error(`Duplicate menu item: ${k}`);
    seen.add(k);
  }
  await db.transaction(async (tx) => {
    await tx.delete(menuOrder).where(and(eq(menuOrder.tenantId, args.tenantId), eq(menuOrder.surface, args.surface)));
    if (args.keys.length === 0) return;
    await tx.insert(menuOrder).values(
      args.keys.map((itemKey, i) => ({ id: randomUUID(), tenantId: args.tenantId, surface: args.surface, parentKey: "", itemKey, position: (i + 1) * 10 })),
    );
  });
};
