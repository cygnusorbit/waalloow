import { desc } from "drizzle-orm";
import { requireMaster } from "@/core/auth/require-master";
import { getDb } from "@/core/db/client";
import { auditLog } from "@/core/db/schema";
import { scoped } from "@/core/db/scoped";
import { getPlatformTenantId } from "@/core/tenancy/platform";
import { DataList } from "@/components/ui/data-list";
import { paramsOf } from "@/core/list-query";
import { PageHeader } from "@/components/ui/page-header";

export default async function AuditPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireMaster();
  const search = paramsOf(await searchParams);
  const db = getDb();
  const tenantId = await getPlatformTenantId(db);
  const rows = tenantId
    ? await scoped(db, { tenantId }).select(auditLog).orderBy(desc(auditLog.createdAt)).limit(100)
    : [];
  return (
    <div className="space-y-6">
      <PageHeader title="Audit log" description={<>The latest 100 recorded actions. <a href="/admin/audit/export" className="underline">Export everything as CSV</a>. To export one tenant or a date range, add <code>?tenant=…&amp;from=2026-12-01&amp;to=2026-12-31</code> to the address.</>} />
      <DataList
        base="/admin/audit" search={search} title="Actions" noun="actions" searchLabel="Search actions" filename="audit-log" empty="Nothing recorded yet."
        rows={rows} rowKey={(r) => r.id} rowLabel={(r) => r.action} searchText={(r) => [r.actorId, r.action, r.target]}
        columns={[
          { head: "When", cell: (r) => r.createdAt.toISOString() },
          { head: "Actor", cell: (r) => r.actorId },
          { head: "Action", cell: (r) => r.action },
          { head: "Target", cell: (r) => r.target },
        ]}
      />
    </div>
  );
}
