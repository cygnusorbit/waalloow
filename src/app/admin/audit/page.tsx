import { desc } from "drizzle-orm";
import { requireMaster } from "@/core/auth/require-master";
import { getDb } from "@/core/db/client";
import { auditLog } from "@/core/db/schema";
import { scoped } from "@/core/db/scoped";
import { getPlatformTenantId } from "@/core/tenancy/platform";

export default async function AuditPage() {
  await requireMaster();
  const db = getDb();
  const tenantId = await getPlatformTenantId(db);
  const rows = tenantId
    ? await scoped(db, { tenantId }).select(auditLog).orderBy(desc(auditLog.createdAt)).limit(100)
    : [];
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Audit log</h1>
      {rows.length === 0 ? (
        <p className="text-sm text-neutral-600">Nothing recorded yet.</p>
      ) : (
        <table className="w-full max-w-4xl text-start text-sm">
          <thead>
            <tr className="border-b border-neutral-200 text-neutral-500">
              <th className="py-2 pe-4 font-medium">When</th>
              <th className="py-2 pe-4 font-medium">Actor</th>
              <th className="py-2 pe-4 font-medium">Action</th>
              <th className="py-2 font-medium">Target</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} className="border-b border-neutral-100">
                <td className="py-2 pe-4">{r.createdAt.toISOString()}</td>
                <td className="py-2 pe-4">{r.actorId}</td>
                <td className="py-2 pe-4">{r.action}</td>
                <td className="py-2">{r.target}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
