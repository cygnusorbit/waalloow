import { requireMaster } from "@/core/auth/require-master";
import { getRequestTenant } from "@/core/auth/request-context";
import { getDb } from "@/core/db/client";
import { formatDate, getLocale } from "@/core/settings/locale";
import { listAllWorkspaces } from "@/core/workspaces/workspaces";
import { PageHeader } from "@/components/ui/page-header";
import { TableCard } from "@/components/ui/table-card";
import { StatCard } from "@/components/ui/stat-card";

export const metadata = { title: "Workspaces · WaallooW admin" };

export default async function WorkspacesPage() {
  await requireMaster();
  const { tenant } = await getRequestTenant();
  const db = getDb();
  const locale = await getLocale(db, tenant.id);
  const rows = await listAllWorkspaces(db, tenant.id);
  return (
    <div className="space-y-6">
      <PageHeader title="Workspaces" description="Every customer gets a workspace the first time they open the app. Team plans (an entitlement named team.seats) let the owner invite people." />
      <dl className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard icon="building" tone="primary" label="Workspaces" value={String(rows.length)} />
        <StatCard icon="users" tone="success" label="Members in all" value={String(rows.reduce((n, w) => n + Number(w.members), 0))} />
      </dl>
      <TableCard title="All workspaces">
      {rows.length === 0 ? <p className="px-6 py-5 text-[0.9375rem] text-muted">No workspaces yet.</p> : (
        <table className="w-full text-start text-sm">
          <thead><tr><th>Workspace</th><th>Owner</th><th>Members</th><th>Created</th></tr></thead>
          <tbody>
            {rows.map((w) => (
              <tr key={w.id} className="border-b border-neutral-100"><td>{w.name}</td><td>{w.ownerEmail ?? ""}</td><td>{w.members}</td><td>{formatDate(w.createdAt, locale)}</td></tr>
            ))}
          </tbody>
        </table>
      )}
      </TableCard>
    </div>
  );
}
