import { and, desc, eq, like, or } from "drizzle-orm";
import type { MySql2Database } from "drizzle-orm/mysql2";
import { tenantUsers, user } from "../db/schema.ts";
import { escapeLike } from "./people.ts";

type Db = MySql2Database<Record<string, unknown>>;
export type CustomerChoice = { email: string; name: string };

/** Customers of one tenant whose email or name contains the text, newest first. With no text, the newest customers. For pick lists. */
export const searchCustomers = async (db: Db, tenantId: string, text: string, limit = 8): Promise<CustomerChoice[]> => {
  const q = text.trim().toLowerCase().slice(0, 100);
  return db
    .select({ email: user.email, name: user.name })
    .from(tenantUsers)
    .innerJoin(user, eq(user.id, tenantUsers.userId))
    .where(and(eq(tenantUsers.tenantId, tenantId), q ? or(like(user.email, `%${escapeLike(q)}%`), like(user.name, `%${escapeLike(q)}%`)) : undefined))
    .orderBy(desc(user.createdAt))
    .limit(Math.min(Math.max(limit, 1), 20));
};
