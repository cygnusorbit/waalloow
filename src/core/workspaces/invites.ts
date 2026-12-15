import { createHash, randomBytes } from "node:crypto";
import { and, eq } from "drizzle-orm";
import type { MySql2Database } from "drizzle-orm/mysql2";
import { scoped } from "../db/scoped.ts";
import { workspaceInvites, workspaceMembers, workspaces } from "../db/schema.ts";
import { getMembership, listInvites, seatLimit, seatsUsed, WorkspaceError, canManageWorkspace } from "./workspaces.ts";

type Db = MySql2Database<Record<string, unknown>>;
export const INVITE_DAYS = 7;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const hashToken = (token: string): string => createHash("sha256").update(token).digest("hex");

/** Create an invite. The link token is returned once; only its hash is stored. */
export const createInvite = async (
  db: Db,
  args: { tenantId: string; workspaceId: string; actorId: string; email: string; role: string; now?: Date },
): Promise<{ token: string; email: string; expiresAt: Date }> => {
  const now = args.now ?? new Date();
  const email = args.email.trim().toLowerCase();
  if (!EMAIL.test(email) || email.length > 191) throw new WorkspaceError("Enter a valid email address.");
  if (!["admin", "member", "viewer"].includes(args.role)) throw new WorkspaceError("Choose admin, member or viewer.");
  const actor = await getMembership(db, args.tenantId, args.workspaceId, args.actorId);
  if (!actor || !canManageWorkspace(actor.role)) throw new WorkspaceError("Only a workspace owner or admin can invite people.");
  if (actor.role === "admin" && args.role === "admin") throw new WorkspaceError("Only the owner can invite an admin.");
  const limit = await seatLimit(db, args.tenantId, actor.ownerUserId);
  if (limit === null) throw new WorkspaceError("Inviting people is part of the Team plan.");
  const pending = (await listInvites(db, args.tenantId, args.workspaceId, now)).find((i) => i.email === email);
  if (pending) throw new WorkspaceError("That address already has an invite waiting. Revoke it to send a new one.");
  if ((await seatsUsed(db, args.tenantId, args.workspaceId, now)) >= limit) throw new WorkspaceError(`All ${limit} seats on your plan are used. Remove someone or upgrade for more.`);
  const s = scoped(db, { tenantId: args.tenantId });
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(now.getTime() + INVITE_DAYS * 86_400_000);
  await s.insert(workspaceInvites, { id: crypto.randomUUID(), workspaceId: args.workspaceId, email, role: args.role as "admin" | "member" | "viewer", tokenHash: hashToken(token), invitedBy: args.actorId, expiresAt });
  return { token, email, expiresAt };
};

export const revokeInvite = async (db: Db, tenantId: string, workspaceId: string, actorId: string, inviteId: string): Promise<void> => {
  const actor = await getMembership(db, tenantId, workspaceId, actorId);
  if (!actor || !canManageWorkspace(actor.role)) throw new WorkspaceError("Only a workspace owner or admin can revoke invites.");
  await scoped(db, { tenantId }).remove(workspaceInvites, and(eq(workspaceInvites.id, inviteId), eq(workspaceInvites.workspaceId, workspaceId))!);
};

export type InviteLookup = { tenantId: string; workspaceId: string; workspaceName: string; email: string; role: string; state: "ok" | "expired" | "used" };

/** Look an invite up by its link token, inside the tenant whose address the link was opened on. */
export const lookupInvite = async (db: Db, tenantId: string, token: string, now = new Date()): Promise<InviteLookup | null> => {
  const [row] = await db
    .select({ tenantId: workspaceInvites.tenantId, workspaceId: workspaceInvites.workspaceId, email: workspaceInvites.email, role: workspaceInvites.role, expiresAt: workspaceInvites.expiresAt, acceptedAt: workspaceInvites.acceptedAt, workspaceName: workspaces.name })
    .from(workspaceInvites)
    .innerJoin(workspaces, eq(workspaces.id, workspaceInvites.workspaceId))
    .where(and(eq(workspaceInvites.tenantId, tenantId), eq(workspaceInvites.tokenHash, hashToken(token))))
    .limit(1);
  if (!row) return null;
  const state = row.acceptedAt ? "used" : row.expiresAt.getTime() <= now.getTime() ? "expired" : "ok";
  return { tenantId: row.tenantId, workspaceId: row.workspaceId, workspaceName: row.workspaceName, email: row.email, role: row.role, state };
};

/** Accept an invite as the signed-in person. Their account email must match the invited address. */
export const acceptInvite = async (db: Db, args: { tenantId: string; token: string; userId: string; userEmail: string; now?: Date }): Promise<{ workspaceId: string }> => {
  const now = args.now ?? new Date();
  const inv = await lookupInvite(db, args.tenantId, args.token, now);
  if (!inv) throw new WorkspaceError("This invite link is not valid.");
  if (inv.state === "used") throw new WorkspaceError("This invite was already used.");
  if (inv.state === "expired") throw new WorkspaceError("This invite has expired. Ask for a new one.");
  if (inv.email !== args.userEmail.trim().toLowerCase()) throw new WorkspaceError(`This invite is for ${inv.email}. Sign in with that address to accept it.`);
  const s = scoped(db, { tenantId: inv.tenantId });
  const [already] = await s.select(workspaceMembers, and(eq(workspaceMembers.workspaceId, inv.workspaceId), eq(workspaceMembers.userId, args.userId))!).limit(1);
  if (!already) await s.insert(workspaceMembers, { id: crypto.randomUUID(), workspaceId: inv.workspaceId, userId: args.userId, role: inv.role as "admin" | "member" | "viewer" });
  await s.update(workspaceInvites, { acceptedAt: now }, eq(workspaceInvites.tokenHash, hashToken(args.token)));
  return { workspaceId: inv.workspaceId };
};

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

/** The invite email. The link works for INVITE_DAYS days and only for the invited address. */
export const composeInviteEmail = (args: { to: string; workspaceName: string; inviterName: string; url: string }) => ({
  to: args.to,
  subject: `${args.inviterName} invited you to ${args.workspaceName}`,
  text: `${args.inviterName} invited you to join ${args.workspaceName}.\n\nOpen this link while signed in with ${args.to}. It works for ${INVITE_DAYS} days.\n\n${args.url}\n`,
  html: `<p>${esc(args.inviterName)} invited you to join <strong>${esc(args.workspaceName)}</strong>.</p><p><a href="${esc(args.url)}">Accept the invite</a></p><p style="color:#666">Open it while signed in with ${esc(args.to)}. It works for ${INVITE_DAYS} days.</p>`,
});
