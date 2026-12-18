"use server";
import { revalidatePath } from "next/cache";
import { requireCustomer } from "../../core/auth/request-context.ts";
import { writeAudit } from "../../core/audit/log.ts";
import { auditWho } from "../../core/auth/viewing.ts";
import { ShareError, createShareLink, revokeShareLink } from "./share.ts";

export type ShareState = { error?: string; url?: string } | undefined;

/** Makes a link and returns its address once; only a hash is kept, so it cannot be shown again. */
export async function createShareLinkAction(projectId: string, _p: ShareState, form: FormData): Promise<ShareState> {
  const s = await requireCustomer();
  try {
    const { id, token } = await createShareLink(s.db, s.tenant.id, s.session.user.id, projectId, String(form.get("expiry") ?? ""));
    await writeAudit(s.db, s.tenant.id, { ...auditWho(s.session), action: "share_link.create", target: projectId, detail: { linkId: id } });
    revalidatePath(`/app/backscreen/${projectId}`);
    return { url: `${s.origin}/share/${token}` };
  } catch (e) {
    if (e instanceof ShareError) return { error: e.message };
    throw e;
  }
}

export async function revokeShareLinkAction(linkId: string): Promise<{ error?: string } | undefined> {
  const s = await requireCustomer();
  try {
    const projectId = await revokeShareLink(s.db, s.tenant.id, s.session.user.id, linkId);
    await writeAudit(s.db, s.tenant.id, { ...auditWho(s.session), action: "share_link.revoke", target: projectId, detail: { linkId } });
    revalidatePath(`/app/backscreen/${projectId}`);
    return undefined;
  } catch (e) {
    if (e instanceof ShareError) return { error: e.message };
    throw e;
  }
}
