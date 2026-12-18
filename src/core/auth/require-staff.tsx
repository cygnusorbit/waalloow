import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getDb } from "../db/client.ts";
import { getPlatformTenantId } from "../tenancy/platform.ts";
import { getOps } from "../ops/ops.ts";
import { parseSecretsKey } from "../crypto/secrets.ts";
import { getStaffRole, staffMustSetUpTwoFactor, type StaffRole } from "../staff/roles.ts";
import { allows, type Level } from "../staff/permissions.ts";
import { loadGrid } from "../staff/permission-store.ts";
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

/**
 * For a page or action that a staff role may use. The Master always passes. Staff pass when the Roles and permissions grid gives their role
 * the level `need` on the page (a key such as "admin.pages") or on any page of an area ("content", "support", "finance").
 */
export const requireStaffAs = async (target: string | string[], need: Level = "view"): Promise<AdminUser> => {
  const a = await requireAdminUser();
  if (!a.master) {
    const tenantId = await getPlatformTenantId(getDb());
    const grid = tenantId ? await loadGrid(getDb(), tenantId) : new Map();
    if (!allows(grid, a.role, target, need)) redirect("/admin");
  }
  if (!a.master) {
    const tenantId = await getPlatformTenantId(getDb());
    const required = tenantId ? (await getOps(getDb(), tenantId, parseSecretsKey(process.env.SECRETS_KEY))).staffTwoFactor : false;
    if (staffMustSetUpTwoFactor({ master: a.master, required, twoFactorEnabled: !!a.session.user.twoFactorEnabled })) redirect("/admin/security");
  }
  return a;
};

/** To change something (an action): needs the manage level. */
export const requireStaff = async (target: string | string[]) => (await requireStaffAs(target, "manage")).session;
/** To look at a page: needs the view level. */
export const requireStaffView = async (target: string | string[]) => (await requireStaffAs(target, "view")).session;
