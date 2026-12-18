import { randomUUID } from "node:crypto";
import { and, eq } from "drizzle-orm";
import type { MySql2Database } from "drizzle-orm/mysql2";
import { rolePermissions } from "../db/schema.ts";
import { scoped } from "../db/scoped.ts";
import { buildGrid, rowsForRole, type Grid, type Level } from "./permissions.ts";
import type { StaffRole } from "./roles.ts";

type Db = MySql2Database<Record<string, unknown>>;

export const loadGrid = async (db: Db, tenantId: string): Promise<Grid> => buildGrid(await scoped(db, { tenantId }).select(rolePermissions));

/** Replaces one role's rights in one transaction. Every page gets a row, so the role stops following the defaults. */
export const saveRolePermissions = async (db: Db, tenantId: string, role: StaffRole, levels: Record<string, Level>): Promise<void> => {
  await db.transaction(async (tx) => {
    await tx.delete(rolePermissions).where(and(eq(rolePermissions.tenantId, tenantId), eq(rolePermissions.role, role)));
    await tx.insert(rolePermissions).values(rowsForRole(role, levels).map((r) => ({ id: randomUUID(), tenantId, role, itemKey: r.itemKey, level: r.level as Level })));
  });
};

/** Back to the built-in rights: the role's rows are removed. */
export const resetRolePermissions = async (db: Db, tenantId: string, role: StaffRole): Promise<void> => {
  await scoped(db, { tenantId }).remove(rolePermissions, eq(rolePermissions.role, role));
};
