import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getDb } from "../db/client.ts";
import { getPlatformTenantId } from "../tenancy/platform.ts";
import { type Area, areasOf, getStaffRole, type StaffRole } from "../staff/roles.ts";
import { getAuth } from "./index.ts";
import { isMaster } from "./master.ts";

export type AdminUser = { session: NonNullable<Awaited<ReturnType<ReturnType<typeof getAuth>["api"]["getSession"]>>>; master: boolean; role: StaffRole | null };

/** Anyone allowed into /admin: the Master, or a person with a staff role. Others go to the sign-in page. */
export const requireAdminUser = async (): Promise<AdminUser> => {
  const session = await getAuth().api.getSession({ headers: await headers() });
  if (!session) redirect("/login");
  const db = getDb();
  if (await isMaster(db, session.user.id)) return { session, master: true, role: null };
  const tenantId = await getPlatformTenantId(db);
  const role = tenantId ? await getStaffRole(db, tenantId, session.user.id) : null;
  if (!role) redirect("/login?error=not-allowed");
  return { session, master: false, role };
};

/** For a page or action that a staff role may use. The Master always passes; staff pass only for their own area. */
export const requireStaffAs = async (area: Area | Area[]): Promise<AdminUser> => {
  const a = await requireAdminUser();
  const wanted = Array.isArray(area) ? area : [area];
  if (!a.master && !wanted.some((w) => areasOf(a.role).includes(w))) redirect("/admin");
  return a;
};

export const requireStaff = async (area: Area | Area[]) => (await requireStaffAs(area)).session;
