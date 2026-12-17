"use server";
import { redirect } from "next/navigation";
import { requireMaster } from "../auth/require-master.tsx";
import { getRequestTenant } from "../auth/request-context.ts";
import { writeAudit } from "../audit/log.ts";
import { getDb } from "../db/client.ts";
import { removeStaff, setStaffRole, StaffError } from "./roles.ts";

const back = (msg: string): never => redirect(`/admin/staff?tab=admin-roles&msg=${encodeURIComponent(msg)}`);

/** Only the Master hands out admin roles. Every change is logged. */
export async function setStaffRoleAction(form: FormData): Promise<void> {
  const session = await requireMaster();
  const { tenant } = await getRequestTenant();
  const db = getDb();
  let msg: string;
  try {
    const email = String(form.get("email") ?? "");
    const role = String(form.get("role") ?? "");
    const { userId } = await setStaffRole(db, tenant.id, email, role);
    await writeAudit(db, tenant.id, { actorId: session.user.id, action: "staff.role", target: userId, detail: { role } });
    msg = `${email.trim().toLowerCase()} is now ${role}.`;
  } catch (e) {
    if (!(e instanceof StaffError)) throw e;
    msg = e.message;
  }
  return back(msg);
}

export async function removeStaffAction(form: FormData): Promise<void> {
  const session = await requireMaster();
  const { tenant } = await getRequestTenant();
  const userId = String(form.get("userId") ?? "");
  await removeStaff(getDb(), tenant.id, userId);
  await writeAudit(getDb(), tenant.id, { actorId: session.user.id, action: "staff.removed", target: userId });
  return back("Admin role removed.");
}
