import { and, eq, type SQL } from "drizzle-orm";
import type { MySql2Database } from "drizzle-orm/mysql2";
import type { MySqlColumn, MySqlTable } from "drizzle-orm/mysql-core";

export type TenantScope = {
  tenantId: string;
  workspaceId?: string;
};

type TenantTable = MySqlTable & { tenantId: MySqlColumn };
type WorkspaceTable = TenantTable & { workspaceId: MySqlColumn };

const requireTenant = (scope: TenantScope): string => {
  if (!scope.tenantId) throw new Error("Scoped access needs a tenantId");
  return scope.tenantId;
};

const requireWorkspace = (scope: TenantScope): string => {
  if (!scope.workspaceId) throw new Error("This table is workspace-scoped: the scope needs a workspaceId");
  return scope.workspaceId;
};

/**
 * The only way module and page code reads or writes tenant tables.
 * Every query is forced through the tenant (and, for workspace tables, workspace) of the scope.
 * An update or delete always needs its own `where`, so there is no unscoped bulk write.
 */
export const scoped = <TSchema extends Record<string, unknown>>(db: MySql2Database<TSchema>, scope: TenantScope) => {
  const tenantId = requireTenant(scope);

  return {
    scope,

    select: <T extends TenantTable>(table: T, where?: SQL) =>
      db.select().from(table).where(and(eq(table.tenantId, tenantId), where)),

    insert: <T extends TenantTable>(table: T, values: Omit<T["$inferInsert"], "tenantId"> & { tenantId?: never }) =>
      db.insert(table).values({ ...values, tenantId } as T["$inferInsert"]),

    update: <T extends TenantTable>(table: T, set: Partial<Omit<T["$inferInsert"], "tenantId">>, where: SQL) =>
      db.update(table).set(set as never).where(and(eq(table.tenantId, tenantId), where)),

    remove: <T extends TenantTable>(table: T, where: SQL) =>
      db.delete(table).where(and(eq(table.tenantId, tenantId), where)),

    selectInWorkspace: <T extends WorkspaceTable>(table: T, where?: SQL) =>
      db
        .select()
        .from(table)
        .where(and(eq(table.tenantId, tenantId), eq(table.workspaceId, requireWorkspace(scope)), where)),

    insertInWorkspace: <T extends WorkspaceTable>(
      table: T,
      values: Omit<T["$inferInsert"], "tenantId" | "workspaceId"> & { tenantId?: never; workspaceId?: never },
    ) => db.insert(table).values({ ...values, tenantId, workspaceId: requireWorkspace(scope) } as T["$inferInsert"]),
  };
};
