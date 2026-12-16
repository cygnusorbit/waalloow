import { requireMaster } from "@/core/auth/require-master";
import { getRequestTenant } from "@/core/auth/request-context";
import { getDb } from "@/core/db/client";
import { listOptins } from "@/core/email/optins";
import { PageHeader } from "@/components/ui/page-header";
import { TableCard } from "@/components/ui/table-card";
import { StatCard } from "@/components/ui/stat-card";
import { PersonCell } from "@/components/ui/avatar";
import { StatusBadge } from "@/components/ui/status-badge";
import { buttonStyles } from "@/components/ui/button";

const smallButton = buttonStyles("secondary", "sm");

export default async function OptinsPage() {
  await requireMaster();
  const { tenant } = await getRequestTenant();
  const rows = await listOptins(getDb(), tenant.id);
  const active = rows.filter((r) => !r.optedOutAt && r.confirmedAt).length;
  const pending = rows.filter((r) => !r.optedOutAt && !r.confirmedAt).length;
  return (
    <div className="space-y-6">
      <PageHeader title="Subscribers" description="Only subscribed people get marketing or go to GoHighLevel. Pending people have not clicked the first sign-in link yet." actions={<a href="/admin/optins/export" className={smallButton}>Export CSV</a>} />
      <dl className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard icon="mail" tone="primary" label="Latest sign-ups" value={String(rows.length)} />
        <StatCard icon="check" tone="success" label="Subscribed" value={String(active)} />
        <StatCard icon="bolt" tone="warning" label="Waiting for the first link click" value={String(pending)} />
        <StatCard icon="close" tone="danger" label="Unsubscribed" value={String(rows.length - active - pending)} />
      </dl>
      <TableCard title="Sign-ups with consent">
      {rows.length === 0 ? <p className="px-6 py-5 text-[0.9375rem] text-muted">No sign-ups with consent yet.</p> : (
        <table className="w-full text-start text-sm">
          <thead><tr>
            <th>Email</th><th>Status</th><th>Source</th><th>Date</th>
          </tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} className="border-b border-neutral-100">
                <td><PersonCell name={r.email} /></td>
                <td><StatusBadge status={r.optedOutAt ? "Unsubscribed" : r.confirmedAt ? "Subscribed" : "Pending"} /></td>
                <td>{r.source}</td>
                <td>{r.createdAt.toISOString().slice(0, 10)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      </TableCard>
    </div>
  );
}
