"use server";
import { revalidatePath } from "next/cache";
import { requireMaster } from "../auth/require-master.tsx";
import { getRequestTenant } from "../auth/request-context.ts";
import { writeAudit } from "../audit/log.ts";
import { getDb } from "../db/client.ts";
import { deleteOptin, deleteOptins } from "./optins.ts";

/** The Master removes one subscriber record. Logged. */
export async function deleteOptinAction(id: string): Promise<undefined> {
  const session = await requireMaster();
  const { tenant } = await getRequestTenant();
  const db = getDb();
  await deleteOptin(db, tenant.id, id);
  await writeAudit(db, tenant.id, { actorId: session.user.id, action: "optin.delete", target: id });
  revalidatePath("/admin/optins");
  revalidatePath("/admin/consent-log");
  return undefined;
}

/** The Master removes the ticked subscriber records (up to 500 at a time). Logged once with the count. */
export async function deleteOptinsAction(form: FormData): Promise<void> {
  const session = await requireMaster();
  const { tenant } = await getRequestTenant();
  const db = getDb();
  const ids = form.getAll("id").map(String).filter(Boolean).slice(0, 500);
  if (ids.length === 0) return;
  await deleteOptins(db, tenant.id, ids);
  await writeAudit(db, tenant.id, { actorId: session.user.id, action: "optin.delete", target: `${ids.length} records`, detail: { count: ids.length } });
  revalidatePath("/admin/optins");
  revalidatePath("/admin/consent-log");
}
