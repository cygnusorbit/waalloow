import { eq } from "drizzle-orm";
import { getTableConfig, MySqlTable, type MySqlColumn } from "drizzle-orm/mysql-core";
import type { MySql2Database } from "drizzle-orm/mysql2";
import * as schema from "../db/schema.ts";
import { scoped } from "../db/scoped.ts";
import { TenantError } from "./tenants.ts";

type Db = MySql2Database<Record<string, unknown>>;
type TenantTable = MySqlTable & { tenantId: MySqlColumn };

/** Tables that only hold a tenant's own settings or history. A tenant with rows in nothing else counts as empty. */
const LIGHT = new Set(["tenant_config", "tenant_modules", "tenant_settings", "tenant_domains", "tenant_contracts", "audit_log", "menu_order"]);

/** Every table that keeps rows per tenant, found from the schema itself so a new table is never forgotten. */
const isTenantTable = (t: unknown): t is TenantTable => t instanceof MySqlTable && "tenantId" in t;

export const tenantTables = (): { name: string; table: TenantTable }[] =>
  (Object.values(schema) as unknown[])
    .filter(isTenantTable)
    .map((table) => ({ name: getTableConfig(table).name, table }))
    .filter((t) => t.name !== "tenants");

/** What a tenant has stored, by table (only tables with rows). */
export const tenantFootprint = async (db: Db, tenantId: string): Promise<Record<string, number>> => {
  const out: Record<string, number> = {};
  for (const { name, table } of tenantTables()) {
    const rows = await scoped(db, { tenantId }).select(table).limit(1000);
    if (rows.length) out[name] = rows.length;
  }
  return out;
};

const hasData = (counts: Record<string, number>) => Object.keys(counts).some((n) => !LIGHT.has(n));

/**
 * Deletes a tenant. An empty one goes at once; one with data is refused (TenantError with the counts, `hasData` true)
 * unless force is set. The platform tenant and a tenant that still has child tenants can never be deleted.
 * Users are global (not per tenant), so no login is removed here.
 */
export class TenantHasData extends TenantError {
  constructor(message: string) { super(message); }
}

export const deleteTenant = async (db: Db, tenantId: string, force: boolean): Promise<void> => {
  const [t] = await db.select().from(schema.tenants).where(eq(schema.tenants.id, tenantId)).limit(1);
  if (!t) throw new TenantError("That tenant no longer exists. Reload the page.");
  if (t.type === "platform") throw new TenantError("The platform tenant cannot be deleted.");
  const [child] = await db.select().from(schema.tenants).where(eq(schema.tenants.parentId, tenantId)).limit(1);
  if (child) throw new TenantError("This tenant still has tenants under it. Delete those first.");
  const counts = await tenantFootprint(db, tenantId);
  if (!force && hasData(counts)) {
    const list = Object.entries(counts).filter(([n]) => !LIGHT.has(n)).map(([n, c]) => `${c} in ${n.replace(/_/g, " ")}`).join(", ");
    throw new TenantHasData(`This tenant still has data (${list}).`);
  }
  await db.transaction(async (tx) => {
    const s = scoped(tx as unknown as Db, { tenantId });
    for (const { table } of tenantTables()) await s.remove(table, eq(table.tenantId, tenantId));
    await tx.delete(schema.tenants).where(eq(schema.tenants.id, tenantId));
  });
};
