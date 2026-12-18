"use server";
import { revalidatePath } from "next/cache";
import { requireCustomer } from "../auth/request-context.ts";
import { writeAudit } from "../audit/log.ts";
import { auditWho } from "../auth/viewing.ts";
import { currentWorkspace } from "./current.ts";
import { removeFromLibrary, shareBackdrop } from "./library.ts";
import { WorkspaceError } from "./workspaces.ts";

export type LibraryState = { error?: string; saved?: boolean } | undefined;

const run = async (work: (s: Awaited<ReturnType<typeof requireCustomer>>, workspaceId: string) => Promise<string>): Promise<LibraryState> => {
  const s = await requireCustomer();
  try {
    const { current } = await currentWorkspace(s.db, s.tenant.id, s.session.user.id);
    const action = await work(s, current.workspaceId);
    await writeAudit(s.db, s.tenant.id, { ...auditWho(s.session), action, target: current.workspaceId });
    revalidatePath("/app/team/library");
    return { saved: true };
  } catch (e) {
    if (e instanceof WorkspaceError) return { error: e.message };
    throw e;
  }
};

export async function shareBackdropAction(_p: LibraryState, form: FormData): Promise<LibraryState> {
  const projectId = String(form.get("projectId") ?? "");
  return run(async (s, ws) => {
    if (!projectId) throw new WorkspaceError("Choose a backdrop to share.");
    await shareBackdrop(s.db, s.tenant.id, ws, s.session.user.id, projectId);
    return "library.share";
  });
}

export async function removeLibraryItemAction(itemId: string): Promise<{ error?: string } | undefined> {
  const r = await run(async (s, ws) => {
    await removeFromLibrary(s.db, s.tenant.id, ws, s.session.user.id, itemId);
    return "library.remove";
  });
  return r?.error ? { error: r.error } : undefined;
}
