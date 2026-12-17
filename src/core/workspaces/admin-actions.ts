"use server";
import { revalidatePath } from "next/cache";
import { requireMaster } from "../auth/require-master.tsx";
import { getRequestTenant } from "../auth/request-context.ts";
import { writeAudit } from "../audit/log.ts";
import { getDb } from "../db/client.ts";
import { getStorage } from "../storage/local.ts";
import { deleteWorkspace, WorkspaceDeleteError } from "./delete.ts";

/** The Master deletes a workspace. The owner gets a new empty one the next time they open the app. */
export async function deleteWorkspaceAction(workspaceId: string): Promise<{ error?: string } | undefined> {
  const session = await requireMaster();
  const { tenant } = await getRequestTenant();
  const db = getDb();
  try {
    await deleteWorkspace(db, getStorage(), tenant.id, workspaceId);
    await writeAudit(db, tenant.id, { actorId: session.user.id, action: "workspace.delete", target: workspaceId });
  } catch (e) {
    if (e instanceof WorkspaceDeleteError) return { error: e.message };
    throw e;
  }
  revalidatePath("/admin/workspaces");
  return undefined;
}
