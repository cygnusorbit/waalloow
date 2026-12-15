import { notFound } from "next/navigation";
import { requireCustomer } from "@/core/auth/request-context";
import { loadEntitlements } from "@/core/entitlements/load";
import { can } from "@/core/entitlements/resolve";
import { currentWorkspace } from "@/core/workspaces/current";
import { modules } from "@/registry";

/**
 * Every CreativeStudio page and action starts here: a signed-in customer of this tenant, whose plan and module switch include
 * CreativeStudio, working in one of their workspaces. A viewer may look but not add or change files.
 */
export const requireStudio = async () => {
  const c = await requireCustomer();
  const entitlements = await loadEntitlements(c.db, c.tenant.id, modules.map((m) => m.key));
  if (!can(entitlements, "creativestudio")) notFound();
  const { list, current } = await currentWorkspace(c.db, c.tenant.id, c.session.user.id);
  return { ...c, workspaces: list, workspace: current, workspaceIds: list.map((w) => w.workspaceId), canEdit: current.role !== "viewer" };
};
