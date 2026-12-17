"use server";
import { revalidatePath } from "next/cache";
import { requireMaster } from "../auth/require-master.tsx";
import { getRequestTenant } from "../auth/request-context.ts";
import { writeAudit } from "../audit/log.ts";
import { getDb } from "../db/client.ts";
import { deleteApiKey, deleteJob, deleteOrder } from "./delete-records.ts";
import { OpsError } from "./ops.ts";

type State = { error?: string } | undefined;

/** One Master-only delete: the reason shows in the Delete button, every delete goes in the audit log. */
const run = async (action: string, target: string, path: string, work: (db: ReturnType<typeof getDb>) => Promise<void>): Promise<State> => {
  const session = await requireMaster();
  const { tenant } = await getRequestTenant();
  const db = getDb();
  try {
    await work(db);
  } catch (e) {
    if (e instanceof OpsError) return { error: e.message };
    throw e;
  }
  await writeAudit(db, tenant.id, { actorId: session.user.id, action, target });
  revalidatePath(path);
  return undefined;
};

/** The Master sees every tenant's orders, so the order's own tenant is passed along with its id. */
export async function deleteOrderAction(tenantId: string, orderId: string): Promise<State> {
  return run("order.delete", orderId, "/admin/orders", (db) => deleteOrder(db, tenantId, orderId));
}

export async function deleteJobAction(jobId: string): Promise<State> {
  const { tenant } = await getRequestTenant();
  return run("job.delete", jobId, "/admin/jobs", (db) => deleteJob(db, tenant.id, jobId));
}

export async function deleteApiKeyAction(keyId: string): Promise<State> {
  const { tenant } = await getRequestTenant();
  return run("apikey.delete", keyId, "/admin/api-keys", (db) => deleteApiKey(db, tenant.id, keyId));
}
