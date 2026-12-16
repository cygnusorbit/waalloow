import { desc } from "drizzle-orm";
import { requireMaster } from "@/core/auth/require-master";
import { getDb } from "@/core/db/client";
import { auditLog } from "@/core/db/schema";
import { scoped } from "@/core/db/scoped";
import { getPlatformTenantId } from "@/core/tenancy/platform";
import { PageHeader } from "@/components/ui/page-header";
import { TableCard } from "@/components/ui/table-card";

export default async function AuditPage() {
  await requireMaster();
  const db = getDb();
  const tenantId = await getPlatformTenantId(db);
  const rows = tenantId
    ? await scoped(db, { tenantId }).select(auditLog).orderBy(desc(auditLog.createdAt)).limit(100)
    : [];
  return (
    <div className="space-y-6">
      <PageHeader title="Audit log" description="The latest 100 recorded actions." />
      <TableCard title="Actions">
      {rows.length === 0 ? (
        <p className="px-6 py-5 text-[0.9375rem] text-muted">Nothing recorded yet.</p>
      ) : (
        <table className="w-full text-start text-sm">
          <thead>
            <tr>
              <th>When</th>
              <th>Actor</th>
              <th>Action</th>
              <th>Target</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} className="border-b border-neutral-100">
                <td>{r.createdAt.toISOString()}</td>
                <td>{r.actorId}</td>
                <td>{r.action}</td>
                <td>{r.target}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      </TableCard>
    </div>
  );
}
