import { and, eq } from "drizzle-orm";
import type { MySql2Database } from "drizzle-orm/mysql2";
import { tenants, tenantUsers, user } from "../db/schema.ts";

/**
 * The Master is a user with role "admin" who is also an owner/admin of the platform tenant.
 * Both are checked on every request, so removing either revokes access.
 */
export const isMaster = async (db: MySql2Database<Record<string, unknown>>, userId: string): Promise<boolean> => {
  const [row] = await db
    .select({ role: user.role, banned: user.banned, memberRole: tenantUsers.role })
    .from(user)
    .innerJoin(tenantUsers, eq(tenantUsers.userId, user.id))
    .innerJoin(tenants, eq(tenants.id, tenantUsers.tenantId))
    .where(and(eq(user.id, userId), eq(tenants.type, "platform")))
    .limit(1);
  return !!row && row.role === "admin" && !row.banned && (row.memberRole === "owner" || row.memberRole === "admin");
};
