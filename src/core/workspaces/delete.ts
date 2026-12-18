import { eq } from "drizzle-orm";
import type { MySql2Database } from "drizzle-orm/mysql2";
import { csAssets, workspaceBrandKits, workspaceInvites, workspaceLibrary, workspaceMembers, workspaces } from "../db/schema.ts";
import { scoped } from "../db/scoped.ts";
import type { TenantStorage } from "../storage/local.ts";

type Db = MySql2Database<Record<string, unknown>>;

export class WorkspaceDeleteError extends Error {}

/** Deletes a workspace with its members, invites, brand kit, files and CreativeStudio pictures. Used when a customer is deleted and by the Master's Delete button. */
export const deleteWorkspace = async (db: Db, storage: TenantStorage, tenantId: string, workspaceId: string): Promise<void> => {
  const s = scoped(db, { tenantId });
  const [w] = await s.select(workspaces, eq(workspaces.id, workspaceId)).limit(1);
  if (!w) throw new WorkspaceDeleteError("That workspace no longer exists. Reload the page.");
  await storage.removeFolder(tenantId, `brand/${w.id}`);
  for (const a of await s.select(csAssets, eq(csAssets.workspaceId, w.id))) await storage.removeFolder(tenantId, `cs/${a.id}`);
  await s.remove(csAssets, eq(csAssets.workspaceId, w.id));
  await s.remove(workspaceLibrary, eq(workspaceLibrary.workspaceId, w.id));
  await s.remove(workspaceInvites, eq(workspaceInvites.workspaceId, w.id));
  await s.remove(workspaceBrandKits, eq(workspaceBrandKits.workspaceId, w.id));
  await s.remove(workspaceMembers, eq(workspaceMembers.workspaceId, w.id));
  await s.remove(workspaces, eq(workspaces.id, w.id));
};
