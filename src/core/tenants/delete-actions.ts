"use server";
import { revalidatePath } from "next/cache";
import { requireMaster } from "../auth/require-master.tsx";
import { getRequestTenant } from "../auth/request-context.ts";
import { writeAudit } from "../audit/log.ts";
import { getDb } from "../db/client.ts";
import { deleteTenant, TenantHasData } from "./delete.ts";
import { TenantError } from "./tenants.ts";

type State = { error?: string; canForce?: boolean } | undefined;

const remove = async (tenantId: string, force: boolean): Promise<State> => {
  const session = await requireMaster();
  const { tenant } = await getRequestTenant();
  const db = getDb();
  try {
    await deleteTenant(db, tenantId, force);
  } catch (e) {
    if (e instanceof TenantHasData) return { error: e.message, canForce: true };
    if (e instanceof TenantError) return { error: e.message };
    throw e;
  }
  await writeAudit(db, tenant.id, { actorId: session.user.id, action: force ? "tenant.delete.forced" : "tenant.delete", target: tenantId });
  revalidatePath("/admin/tenants");
  revalidatePath("/admin/modules");
  return undefined;
};

/** The Master deletes an empty tenant. A tenant with data is refused and can be forced with deleteTenantAnywayAction. */
export async function deleteTenantAction(tenantId: string): Promise<State> {
  return remove(tenantId, false);
}

/** The Master deletes a tenant together with its data (the page asks for the tenant name first). */
export async function deleteTenantAnywayAction(tenantId: string): Promise<State> {
  return remove(tenantId, true);
}
