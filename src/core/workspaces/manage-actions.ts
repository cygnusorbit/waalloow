"use server";
import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { requireCustomer } from "../auth/request-context.ts";
import { writeAudit } from "../audit/log.ts";
import { auditWho } from "../auth/viewing.ts";
import { currentWorkspace } from "./current.ts";
import { createWorkspace, renameWorkspace, transferWorkspace, WorkspaceError } from "./workspaces.ts";
import { deleteWorkspace } from "./delete.ts";
import { canDeleteWorkspace } from "./workspace-rules.ts";
import { getStorage } from "../storage/local.ts";

export type ManageState = { error?: string; saved?: boolean } | undefined;
const text = (f: FormData, n: string) => String(f.get(n) ?? "");

const run = async (action: string, work: (s: Awaited<ReturnType<typeof requireCustomer>>, workspaceId: string) => Promise<string>): Promise<ManageState> => {
  const s = await requireCustomer();
  try {
    const { current } = await currentWorkspace(s.db, s.tenant.id, s.session.user.id);
    const target = await work(s, current.workspaceId);
    await writeAudit(s.db, s.tenant.id, { ...auditWho(s.session), action, target });
    revalidatePath("/app", "layout");
    return { saved: true };
  } catch (e) {
    if (e instanceof WorkspaceError) return { error: e.message };
    throw e;
  }
};

export async function createWorkspaceAction(_p: ManageState, form: FormData): Promise<ManageState> {
  return run("workspace.create", async (s) => {
    const id = await createWorkspace(s.db, s.tenant.id, s.session.user.id, text(form, "name"));
    (await cookies()).set("ws", id, { path: "/", httpOnly: true, sameSite: "lax" });
    return id;
  });
}

export async function renameWorkspaceAction(_p: ManageState, form: FormData): Promise<ManageState> {
  return run("workspace.rename", async (s, ws) => {
    await renameWorkspace(s.db, s.tenant.id, ws, s.session.user.id, text(form, "name"));
    return ws;
  });
}

export async function transferWorkspaceAction(_p: ManageState, form: FormData): Promise<ManageState> {
  return run("workspace.transfer", async (s, ws) => {
    const to = text(form, "newOwner");
    if (!to) throw new WorkspaceError("Choose who gets the workspace.");
    await transferWorkspace(s.db, s.tenant.id, ws, s.session.user.id, to);
    return ws;
  });
}

/** The owner deletes the workspace they are in. Its members, invites, brand kit, library and files go with it; they land back in their personal workspace. */
export async function deleteOwnWorkspaceAction(): Promise<{ error?: string } | undefined> {
  const s = await requireCustomer();
  const { current } = await currentWorkspace(s.db, s.tenant.id, s.session.user.id);
  if (!canDeleteWorkspace(current.role, current.personal)) return { error: "Only the owner can delete a workspace you created, and your own workspace stays." };
  await deleteWorkspace(s.db, getStorage(), s.tenant.id, current.workspaceId);
  await writeAudit(s.db, s.tenant.id, { ...auditWho(s.session), action: "workspace.delete", target: current.workspaceId });
  (await cookies()).delete("ws");
  revalidatePath("/app", "layout");
  return undefined;
}
