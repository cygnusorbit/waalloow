import { eq } from "drizzle-orm";
import type { MySql2Database } from "drizzle-orm/mysql2";
import { tenants } from "../db/schema.ts";

export const getPlatformTenantId = async (db: MySql2Database<Record<string, unknown>>): Promise<string | null> => {
  const [row] = await db.select({ id: tenants.id }).from(tenants).where(eq(tenants.type, "platform")).limit(1);
  return row?.id ?? null;
};
