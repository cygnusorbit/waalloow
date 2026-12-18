"use server";
import { revalidatePath } from "next/cache";
import { requireMaster } from "../auth/require-master.tsx";
import { getRequestTenant } from "../auth/request-context.ts";
import { writeAudit } from "../audit/log.ts";
import { getDb } from "../db/client.ts";
import { levelFromSwitches, PERMISSION_KEYS, type Level } from "./permissions.ts";
import { resetRolePermissions, saveRolePermissions } from "./permission-store.ts";
import { isStaffRole } from "./roles.ts";

export type PermissionState = { error?: string; saved?: boolean } | undefined;

/** Master only. The grid is the rule for the menu and for every page and save of the staff roles. */
export async function saveRolePermissionsAction(_p: PermissionState, form: FormData): Promise<PermissionState> {
  const session = await requireMaster();
  const role = String(form.get("role") ?? "");
  if (!isStaffRole(role)) return { error: "Unknown role." };
  const levels: Record<string, Level> = {};
  for (const key of PERMISSION_KEYS) levels[key] = levelFromSwitches(form.get(`view:${key}`) === "on", form.get(`manage:${key}`) === "on");
  const { tenant } = await getRequestTenant();
  await saveRolePermissions(getDb(), tenant.id, role, levels);
  await writeAudit(getDb(), tenant.id, { actorId: session.user.id, action: "staff.permissions.save", target: role, detail: levels });
  revalidatePath("/admin", "layout");
  return { saved: true };
}

export async function resetRolePermissionsAction(_p: PermissionState, form: FormData): Promise<PermissionState> {
  const session = await requireMaster();
  const role = String(form.get("role") ?? "");
  if (!isStaffRole(role)) return { error: "Unknown role." };
  const { tenant } = await getRequestTenant();
  await resetRolePermissions(getDb(), tenant.id, role);
  await writeAudit(getDb(), tenant.id, { actorId: session.user.id, action: "staff.permissions.reset", target: role });
  revalidatePath("/admin", "layout");
  return { saved: true };
}
