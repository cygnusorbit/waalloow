import { RolePermissionForm } from "@/components/permission-forms";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { requireMaster } from "@/core/auth/require-master";
import { getRequestTenant } from "@/core/auth/request-context";
import { getDb } from "@/core/db/client";
import { platformManifest } from "@/core/modules/core";
import { loadGrid } from "@/core/staff/permission-store";
import { levelOf, PERMISSION_KEYS } from "@/core/staff/permissions";
import { listStaff, STAFF_ROLES, type StaffRole } from "@/core/staff/roles";

export const metadata = { title: "Roles and permissions · WaallooW" };

export default async function RolesPermissionsPage() {
  await requireMaster();
  const { tenant } = await getRequestTenant();
  const db = getDb();
  const [grid, staff] = await Promise.all([loadGrid(db, tenant.id), listStaff(db, tenant.id)]);
  const label = new Map(platformManifest.menu.map((i) => [i.key, i.label]));
  return (
    <div className="space-y-6">
      <PageHeader title="Roles and permissions" description="What each admin role may open and change. The Master can always do everything. A role you have not changed keeps its built-in rights. Give someone a role on Staff and roles." />
      {(Object.keys(STAFF_ROLES) as StaffRole[]).map((role) => (
        <Card key={role}>
          <CardHeader title={STAFF_ROLES[role].label} subtitle={`${STAFF_ROLES[role].help} ${staff.filter((s) => s.role === role).length} people have this role.${grid.has(role) ? " Changed from the default." : ""}`} />
          <CardBody className="pt-0">
            <RolePermissionForm role={role} rows={PERMISSION_KEYS.map((key) => ({ key, label: label.get(key) ?? key, level: levelOf(grid, role, key) }))} />
          </CardBody>
        </Card>
      ))}
    </div>
  );
}
