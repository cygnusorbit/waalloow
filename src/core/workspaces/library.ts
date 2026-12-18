import { randomUUID } from "node:crypto";
import { and, desc, eq } from "drizzle-orm";
import type { MySql2Database } from "drizzle-orm/mysql2";
import { bsProjects, workspaceLibrary } from "../db/schema.ts";
import { scoped } from "../db/scoped.ts";
import { canAddToLibrary, canRemoveFromLibrary } from "./library-rules.ts";
import { WorkspaceError, getMembership } from "./workspaces.ts";

type Db = MySql2Database<Record<string, unknown>>;

export const listLibrary = (db: Db, tenantId: string, workspaceId: string) =>
  scoped(db, { tenantId }).select(workspaceLibrary, eq(workspaceLibrary.workspaceId, workspaceId)).orderBy(desc(workspaceLibrary.createdAt));

/** Puts one of the person's own backdrops in the workspace's Shared library. Sharing it twice does nothing. */
export const shareBackdrop = async (db: Db, tenantId: string, workspaceId: string, userId: string, projectId: string): Promise<void> => {
  const m = await getMembership(db, tenantId, workspaceId, userId);
  if (!m || !canAddToLibrary(m.role)) throw new WorkspaceError("Your role in this workspace can look at the Shared library but not add to it.");
  const [p] = await scoped(db, { tenantId }).select(bsProjects, and(eq(bsProjects.id, projectId), eq(bsProjects.userId, userId))).limit(1);
  if (!p) throw new WorkspaceError("Backdrop not found.");
  const [again] = await scoped(db, { tenantId }).select(workspaceLibrary, and(eq(workspaceLibrary.workspaceId, workspaceId), eq(workspaceLibrary.projectId, projectId))).limit(1);
  if (again) return;
  await db.insert(workspaceLibrary).values({ id: randomUUID(), tenantId, workspaceId, sharedBy: userId, projectId, name: p.brandName.slice(0, 120) });
};

export const removeFromLibrary = async (db: Db, tenantId: string, workspaceId: string, userId: string, itemId: string): Promise<void> => {
  const m = await getMembership(db, tenantId, workspaceId, userId);
  const [item] = await scoped(db, { tenantId }).select(workspaceLibrary, and(eq(workspaceLibrary.id, itemId), eq(workspaceLibrary.workspaceId, workspaceId))).limit(1);
  if (!m || !item) throw new WorkspaceError("Item not found.");
  if (!canRemoveFromLibrary(m.role, item.sharedBy, userId)) throw new WorkspaceError("Only the person who shared it, or a workspace owner or admin, can remove it.");
  await db.delete(workspaceLibrary).where(and(eq(workspaceLibrary.tenantId, tenantId), eq(workspaceLibrary.id, itemId)));
};

/** An item the person may open: they must belong to the item's workspace. Returns the owner of the backdrop so the file can be read. */
export const openLibraryItem = async (db: Db, tenantId: string, userId: string, itemId: string) => {
  const [item] = await scoped(db, { tenantId }).select(workspaceLibrary, eq(workspaceLibrary.id, itemId)).limit(1);
  if (!item || !(await getMembership(db, tenantId, item.workspaceId, userId))) return null;
  return item;
};
