import { requireMaster } from "@/core/auth/require-master";
import { getRequestTenant } from "@/core/auth/request-context";
import { getDb } from "@/core/db/client";
import { formatDate, getLocale } from "@/core/settings/locale";
import { deleteWorkspaceAction } from "@/core/workspaces/admin-actions";
import { listAllWorkspaces } from "@/core/workspaces/workspaces";
import { ConfirmDelete } from "@/components/ui/confirm-delete";
import { DataList } from "@/components/ui/data-list";
import { paramsOf } from "@/core/list-query";
import { PageHeader } from "@/components/ui/page-header";
import { StatCard } from "@/components/ui/stat-card";

export const metadata = { title: "Workspaces · WaallooW admin" };

export default async function WorkspacesPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireMaster();
  const { tenant } = await getRequestTenant();
  const db = getDb();
  const search = paramsOf(await searchParams);
  const locale = await getLocale(db, tenant.id);
  const rows = await listAllWorkspaces(db, tenant.id);
  return (
    <div className="space-y-6">
      <PageHeader title="Workspaces" description="Every customer gets a workspace the first time they open the app. Team plans (an entitlement named team.seats) let the owner invite people." />
      <dl className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard icon="building" tone="primary" label="Workspaces" value={String(rows.length)} />
        <StatCard icon="users" tone="success" label="Members in all" value={String(rows.reduce((n, w) => n + Number(w.members), 0))} />
      </dl>
      <DataList
        base="/admin/workspaces" search={search} title="All workspaces" noun="workspaces" searchLabel="Search workspaces" filename="workspaces" empty="No workspaces yet."
        rows={rows} rowKey={(w) => w.id} rowLabel={(w) => w.name} searchText={(w) => [w.name, w.ownerEmail]}
        columns={[
          { head: "Workspace", cell: (w) => w.name },
          { head: "Owner", cell: (w) => w.ownerEmail ?? "" },
          { head: "Members", cell: (w) => String(w.members) },
          { head: "Created", cell: (w) => formatDate(w.createdAt, locale) },
          { head: "Actions", actions: true, cell: (w) => <ConfirmDelete name={w.name} label="Delete workspace" warning="Its members, brand kit and files are deleted." onDelete={deleteWorkspaceAction.bind(null, w.id)} /> },
        ]}
      />
    </div>
  );
}
