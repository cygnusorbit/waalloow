import { and, eq, count } from "drizzle-orm";
import type { MySql2Database } from "drizzle-orm/mysql2";
import { scoped } from "../db/scoped.ts";
import { user, workspaceInvites, workspaceMembers, workspaces } from "../db/schema.ts";
import { getUserPlan } from "../subscriptions/service.ts";
import { canCreateWorkspace, canRenameWorkspace, canTransferWorkspace, cleanWorkspaceName, TEAM_WORKSPACES_KEY } from "./workspace-rules.ts";

type Db = MySql2Database<Record<string, unknown>>;
export class WorkspaceError extends Error {}

export type WsRole = "owner" | "admin" | "member" | "viewer";
/** The plan entitlement that switches Team features on. Its limit is the number of seats; no number means unlimited. */
export const TEAM_SEATS_KEY = "team.seats";

const canManage = (r: WsRole) => r === "owner" || r === "admin";
export const canManageWorkspace = canManage;

/** Every person gets one workspace of their own on first visit. Safe to call on every request. */
export const ensurePersonalWorkspace = async (db: Db, tenantId: string, userId: string, name = "My workspace"): Promise<string> => {
  const s = scoped(db, { tenantId });
  const [have] = await s.select(workspaces, eq(workspaces.personalFor, userId)).limit(1);
  if (have) return have.id;
  const id = crypto.randomUUID();
  try {
    await s.insert(workspaces, { id, name, ownerUserId: userId, personalFor: userId });
    await s.insert(workspaceMembers, { id: crypto.randomUUID(), workspaceId: id, userId, role: "owner" });
    return id;
  } catch {
    // Two requests at once: the unique key let one win, so read the winner.
    const [again] = await s.select(workspaces, eq(workspaces.personalFor, userId)).limit(1);
    if (!again) throw new WorkspaceError("Could not set up your workspace. Try again.");
    return again.id;
  }
};

export type Membership = { workspaceId: string; name: string; role: WsRole; ownerUserId: string | null; personal: boolean };

export const listMemberships = async (db: Db, tenantId: string, userId: string): Promise<Membership[]> => {
  const rows = await db
    .select({ workspaceId: workspaces.id, name: workspaces.name, role: workspaceMembers.role, ownerUserId: workspaces.ownerUserId, personalFor: workspaces.personalFor })
    .from(workspaceMembers)
    .innerJoin(workspaces, eq(workspaces.id, workspaceMembers.workspaceId))
    .where(and(eq(workspaceMembers.tenantId, tenantId), eq(workspaceMembers.userId, userId)));
  return rows.map(({ personalFor, ...r }) => ({ ...r, personal: personalFor !== null }));
};

/** The workspace to show: the one chosen in the switcher if the person belongs to it, else their own, else the first. */
export const pickWorkspace = (list: Membership[], chosen: string | undefined, userId: string): Membership | null =>
  list.find((m) => m.workspaceId === chosen) ?? list.find((m) => m.personal && m.ownerUserId === userId) ?? list[0] ?? null;

export const getMembership = async (db: Db, tenantId: string, workspaceId: string, userId: string): Promise<Membership | null> =>
  (await listMemberships(db, tenantId, userId)).find((m) => m.workspaceId === workspaceId) ?? null;

/** Team features are on when the workspace owner's plan has the team.seats entitlement. Returns the seat limit (Infinity = unlimited) or null when off. */
export const seatLimit = async (db: Db, tenantId: string, ownerUserId: string | null): Promise<number | null> => {
  if (!ownerUserId) return null;
  const up = await getUserPlan(db, tenantId, ownerUserId);
  if (up.master) return Number.POSITIVE_INFINITY;
  if (!up.entitlements.has(TEAM_SEATS_KEY)) return null;
  const v = up.entitlements.get(TEAM_SEATS_KEY);
  return v === null || v === undefined ? Number.POSITIVE_INFINITY : v;
};

export const listMembers = async (db: Db, tenantId: string, workspaceId: string) =>
  db
    .select({ userId: workspaceMembers.userId, role: workspaceMembers.role, email: user.email, name: user.name, since: workspaceMembers.createdAt })
    .from(workspaceMembers)
    .innerJoin(user, eq(user.id, workspaceMembers.userId))
    .where(and(eq(workspaceMembers.tenantId, tenantId), eq(workspaceMembers.workspaceId, workspaceId)));

/** Seats in use: members plus invites still waiting. */
export const seatsUsed = async (db: Db, tenantId: string, workspaceId: string, now = new Date()): Promise<number> => {
  const [m] = await db.select({ n: count() }).from(workspaceMembers).where(and(eq(workspaceMembers.tenantId, tenantId), eq(workspaceMembers.workspaceId, workspaceId)));
  const pending = (await listInvites(db, tenantId, workspaceId, now)).length;
  return Number(m?.n ?? 0) + pending;
};

export const listInvites = async (db: Db, tenantId: string, workspaceId: string, now = new Date()) => {
  const rows = await scoped(db, { tenantId }).select(workspaceInvites, eq(workspaceInvites.workspaceId, workspaceId));
  return rows.filter((r) => !r.acceptedAt && r.expiresAt.getTime() > now.getTime());
};

const requireManager = async (db: Db, tenantId: string, workspaceId: string, actorId: string): Promise<Membership> => {
  const m = await getMembership(db, tenantId, workspaceId, actorId);
  if (!m || !canManage(m.role)) throw new WorkspaceError("Only a workspace owner or admin can do that.");
  return m;
};

export const changeMemberRole = async (db: Db, tenantId: string, workspaceId: string, actorId: string, targetId: string, role: string): Promise<void> => {
  const actor = await requireManager(db, tenantId, workspaceId, actorId);
  if (!["admin", "member", "viewer"].includes(role)) throw new WorkspaceError("Choose admin, member or viewer.");
  const target = await getMembership(db, tenantId, workspaceId, targetId);
  if (!target) throw new WorkspaceError("That person is not in this workspace.");
  if (target.role === "owner") throw new WorkspaceError("The owner's role cannot be changed.");
  if (actor.role === "admin" && target.role === "admin") throw new WorkspaceError("Only the owner can change another admin.");
  await scoped(db, { tenantId }).update(workspaceMembers, { role: role as WsRole }, and(eq(workspaceMembers.workspaceId, workspaceId), eq(workspaceMembers.userId, targetId))!);
};

export const removeMember = async (db: Db, tenantId: string, workspaceId: string, actorId: string, targetId: string): Promise<void> => {
  const target = await getMembership(db, tenantId, workspaceId, targetId);
  if (!target) throw new WorkspaceError("That person is not in this workspace.");
  if (target.role === "owner") throw new WorkspaceError("The owner cannot be removed. The workspace needs an owner.");
  // Anyone may leave; removing someone else needs owner or admin (and only the owner may remove an admin).
  if (actorId !== targetId) {
    const actor = await requireManager(db, tenantId, workspaceId, actorId);
    if (actor.role === "admin" && target.role === "admin") throw new WorkspaceError("Only the owner can remove an admin.");
  }
  await scoped(db, { tenantId }).remove(workspaceMembers, and(eq(workspaceMembers.workspaceId, workspaceId), eq(workspaceMembers.userId, targetId))!);
};

/** Makes a new workspace the person owns. Their plan's team.workspaces entitlement says how many extra ones they may have. */
export const createWorkspace = async (db: Db, tenantId: string, userId: string, rawName: string): Promise<string> => {
  let name: string;
  try { name = cleanWorkspaceName(rawName); } catch (e) { throw new WorkspaceError(e instanceof Error ? e.message : "Name is not valid."); }
  const up = await getUserPlan(db, tenantId, userId);
  const limit = up.master ? null : up.entitlements.has(TEAM_WORKSPACES_KEY) ? (up.entitlements.get(TEAM_WORKSPACES_KEY) ?? null) : undefined;
  const owned = (await scoped(db, { tenantId }).select(workspaces, eq(workspaces.ownerUserId, userId))).filter((w) => w.personalFor === null).length;
  if (!canCreateWorkspace(limit, owned)) throw new WorkspaceError("Your plan does not include another workspace. See plans for more.");
  const id = crypto.randomUUID();
  const s = scoped(db, { tenantId });
  await s.insert(workspaces, { id, name, ownerUserId: userId });
  await s.insert(workspaceMembers, { id: crypto.randomUUID(), workspaceId: id, userId, role: "owner" });
  return id;
};

export const renameWorkspace = async (db: Db, tenantId: string, workspaceId: string, actorId: string, rawName: string): Promise<void> => {
  const m = await getMembership(db, tenantId, workspaceId, actorId);
  if (!m || !canRenameWorkspace(m.role)) throw new WorkspaceError("Only a workspace owner or admin can rename it.");
  let name: string;
  try { name = cleanWorkspaceName(rawName); } catch (e) { throw new WorkspaceError(e instanceof Error ? e.message : "Name is not valid."); }
  await scoped(db, { tenantId }).update(workspaces, { name }, eq(workspaces.id, workspaceId));
};

/** The owner hands a created workspace to another member. They become owner; the old owner stays as admin. The seats now follow the new owner's plan. */
export const transferWorkspace = async (db: Db, tenantId: string, workspaceId: string, actorId: string, newOwnerId: string): Promise<void> => {
  const m = await getMembership(db, tenantId, workspaceId, actorId);
  if (!m || !canTransferWorkspace(m.role, m.personal)) throw new WorkspaceError(m?.personal ? "Your own personal workspace stays with you." : "Only the owner can hand the workspace over.");
  if (newOwnerId === actorId) throw new WorkspaceError("Choose someone else.");
  const target = await getMembership(db, tenantId, workspaceId, newOwnerId);
  if (!target) throw new WorkspaceError("That person is not in this workspace.");
  const s = scoped(db, { tenantId });
  await s.update(workspaceMembers, { role: "owner" }, and(eq(workspaceMembers.workspaceId, workspaceId), eq(workspaceMembers.userId, newOwnerId))!);
  await s.update(workspaceMembers, { role: "admin" }, and(eq(workspaceMembers.workspaceId, workspaceId), eq(workspaceMembers.userId, actorId))!);
  await s.update(workspaces, { ownerUserId: newOwnerId }, eq(workspaces.id, workspaceId));
};

/** For the Master's read-only /admin/workspaces list. */
export const listAllWorkspaces = async (db: Db, tenantId: string) => {
  const rows = await db
    .select({ id: workspaces.id, name: workspaces.name, createdAt: workspaces.createdAt, ownerEmail: user.email })
    .from(workspaces)
    .leftJoin(user, eq(user.id, workspaces.ownerUserId))
    .where(eq(workspaces.tenantId, tenantId));
  const counts = await db.select({ workspaceId: workspaceMembers.workspaceId, n: count() }).from(workspaceMembers).where(eq(workspaceMembers.tenantId, tenantId)).groupBy(workspaceMembers.workspaceId);
  const byId = new Map(counts.map((c) => [c.workspaceId, Number(c.n)]));
  return rows.map((r) => ({ ...r, members: byId.get(r.id) ?? 0 }));
};
