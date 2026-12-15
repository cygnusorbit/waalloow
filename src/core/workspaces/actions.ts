"use server";
import { cookies } from "next/headers";
import { currentWorkspace } from "./current.ts";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireCustomer } from "../auth/request-context.ts";
import { writeAudit } from "../audit/log.ts";
import { parseSecretsKey } from "../crypto/secrets.ts";
import { resolveMailer } from "../email/settings.ts";
import { STYLE_LABELS } from "../../modules/backscreen/styles.ts";
import { getStorage } from "../storage/local.ts";
import { BrandImageError, MAX_BRAND_BYTES } from "../site/brand.ts";
import { getBrandKit, removeKitLogo, saveBrandKit, saveKitLogo, validateKit } from "./brandkit.ts";
import { acceptInvite, composeInviteEmail, createInvite, revokeInvite } from "./invites.ts";
import { canManageWorkspace, changeMemberRole, getMembership, removeMember, WorkspaceError } from "./workspaces.ts";

export type TeamState = { error?: string; saved?: boolean; link?: string; note?: string } | undefined;
const text = (f: FormData, n: string) => String(f.get(n) ?? "");

const guarded = async (work: () => Promise<TeamState>): Promise<TeamState> => {
  try {
    return await work();
  } catch (e) {
    if (e instanceof WorkspaceError || e instanceof BrandImageError) return { error: e.message };
    throw e;
  }
};

/** Someone viewing as a customer may look but not change team settings. */
const refuseWhileViewing = (s: { session: unknown }) => {
  if ((s.session as { impersonatedBy?: string | null }).impersonatedBy) throw new WorkspaceError("You are viewing as this customer, so changes are turned off.");
};

export async function switchWorkspaceAction(form: FormData): Promise<void> {
  const { session, tenant, db } = await requireCustomer();
  const id = text(form, "workspaceId");
  if (await getMembership(db, tenant.id, id, session.user.id)) (await cookies()).set("ws", id, { path: "/", httpOnly: true, sameSite: "lax" });
  revalidatePath("/app", "layout");
}

export async function inviteAction(_p: TeamState, form: FormData): Promise<TeamState> {
  const { session, tenant, origin, db } = await requireCustomer();
  return guarded(async () => {
    refuseWhileViewing(session);
    const { current } = await currentWorkspace(db, tenant.id, session.user.id);
    const inv = await createInvite(db, { tenantId: tenant.id, workspaceId: current.workspaceId, actorId: session.user.id, email: text(form, "email"), role: text(form, "role") });
    const link = `${origin}/invite/${inv.token}`;
    let note = "No email is set up yet, so copy the link and send it yourself.";
    try {
      const mailer = await resolveMailer(db, tenant.id, parseSecretsKey(process.env.SECRETS_KEY));
      if (mailer) {
        await mailer.send(composeInviteEmail({ to: inv.email, workspaceName: current.name, inviterName: session.user.name, url: link }));
        note = `We emailed ${inv.email}. You can also copy the link.`;
      }
    } catch {
      note = "The email could not be sent, so copy the link and send it yourself.";
    }
    await writeAudit(db, tenant.id, { actorId: session.user.id, action: "workspace.invite", target: inv.email, detail: { workspaceId: current.workspaceId } });
    revalidatePath("/app/team/invites");
    return { saved: true, link, note };
  });
}

export async function revokeInviteAction(_p: TeamState, form: FormData): Promise<TeamState> {
  const { session, tenant, db } = await requireCustomer();
  return guarded(async () => {
    refuseWhileViewing(session);
    const { current } = await currentWorkspace(db, tenant.id, session.user.id);
    await revokeInvite(db, tenant.id, current.workspaceId, session.user.id, text(form, "id"));
    await writeAudit(db, tenant.id, { actorId: session.user.id, action: "workspace.invite_revoked", target: text(form, "id") });
    revalidatePath("/app/team/invites");
    return { saved: true };
  });
}

export async function changeRoleAction(_p: TeamState, form: FormData): Promise<TeamState> {
  const { session, tenant, db } = await requireCustomer();
  return guarded(async () => {
    refuseWhileViewing(session);
    const { current } = await currentWorkspace(db, tenant.id, session.user.id);
    await changeMemberRole(db, tenant.id, current.workspaceId, session.user.id, text(form, "userId"), text(form, "role"));
    await writeAudit(db, tenant.id, { actorId: session.user.id, action: "workspace.role", target: text(form, "userId"), detail: { role: text(form, "role") } });
    revalidatePath("/app/team/members");
    return { saved: true };
  });
}

export async function removeMemberAction(_p: TeamState, form: FormData): Promise<TeamState> {
  const { session, tenant, db } = await requireCustomer();
  return guarded(async () => {
    refuseWhileViewing(session);
    const { current } = await currentWorkspace(db, tenant.id, session.user.id);
    await removeMember(db, tenant.id, current.workspaceId, session.user.id, text(form, "userId"));
    await writeAudit(db, tenant.id, { actorId: session.user.id, action: "workspace.member_removed", target: text(form, "userId") });
    revalidatePath("/app/team/members");
    return { saved: true };
  });
}

export async function acceptInviteAction(token: string): Promise<void> {
  const { session, tenant, db } = await requireCustomer();
  let ok = false;
  try {
    const { workspaceId } = await acceptInvite(db, { tenantId: tenant.id, token, userId: session.user.id, userEmail: session.user.email });
    (await cookies()).set("ws", workspaceId, { path: "/", httpOnly: true, sameSite: "lax" });
    await writeAudit(db, tenant.id, { actorId: session.user.id, action: "workspace.invite_accepted", target: workspaceId });
    ok = true;
  } catch (e) {
    if (!(e instanceof WorkspaceError)) throw e;
    redirect(`/invite/${encodeURIComponent(token)}?error=${encodeURIComponent(e.message)}`);
  }
  if (ok) redirect("/app/team/members");
}

export async function saveBrandKitAction(_p: TeamState, form: FormData): Promise<TeamState> {
  const { session, tenant, db } = await requireCustomer();
  return guarded(async () => {
    refuseWhileViewing(session);
    const { current } = await currentWorkspace(db, tenant.id, session.user.id);
    if (!canManageWorkspace(current.role)) throw new WorkspaceError("Only a workspace owner or admin can change the brand kit.");
    const old = await getBrandKit(db, tenant.id, current.workspaceId);
    const kit = validateKit(
      {
        brandName: text(form, "brandName"),
        brandColor: text(form, "brandColor"),
        approvedStyles: form.getAll("approvedStyles").map(String),
        lockColor: form.get("lockColor") === "on",
        lockStyles: form.get("lockStyles") === "on",
        hasLogo: old.hasLogo,
      },
      STYLE_LABELS.map((s) => s.value),
    );
    const file = form.get("logo");
    if (file instanceof File && file.size > 0) {
      if (file.size > MAX_BRAND_BYTES.logo) throw new WorkspaceError("The logo must be smaller than 500 KB.");
      await saveKitLogo(db, getStorage(), tenant.id, current.workspaceId, Buffer.from(await file.arrayBuffer()));
      kit.hasLogo = true;
    }
    await saveBrandKit(db, tenant.id, current.workspaceId, kit);
    await writeAudit(db, tenant.id, { actorId: session.user.id, action: "workspace.brand_kit", target: current.workspaceId });
    revalidatePath("/app/brand-kit");
    return { saved: true };
  });
}

export async function removeLogoAction(): Promise<TeamState> {
  const { session, tenant, db } = await requireCustomer();
  return guarded(async () => {
    refuseWhileViewing(session);
    const { current } = await currentWorkspace(db, tenant.id, session.user.id);
    if (!canManageWorkspace(current.role)) throw new WorkspaceError("Only a workspace owner or admin can change the brand kit.");
    await removeKitLogo(db, getStorage(), tenant.id, current.workspaceId);
    revalidatePath("/app/brand-kit");
    return { saved: true };
  });
}
