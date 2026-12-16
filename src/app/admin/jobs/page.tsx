import { CancelJob, RetryJob, RunNowForm } from "@/components/ops-forms";
import { requireMaster } from "@/core/auth/require-master";
import { getRequestTenant } from "@/core/auth/request-context";
import { getDb } from "@/core/db/client";
import { isJobType, JOB_TYPES, listJobs } from "@/core/jobs/jobs";
import { formatDate, getLocale } from "@/core/settings/locale";
import { PageHeader } from "@/components/ui/page-header";
import { TableCard } from "@/components/ui/table-card";
import { StatCard } from "@/components/ui/stat-card";
import { StatusBadge } from "@/components/ui/status-badge";

const STATUS = { queued: "Waiting", running: "Running", done: "Done", failed: "Failed", cancelled: "Cancelled" } as const;

export default async function JobQueuePage() {
  await requireMaster();
  const { tenant } = await getRequestTenant();
  const db = getDb();
  const [list, locale] = await Promise.all([listJobs(db, tenant.id), getLocale(db, tenant.id)]);
  const cronReady = Boolean(process.env.JOBS_RUN_TOKEN && process.env.JOBS_RUN_TOKEN.length >= 16);
  return (
    <div className="space-y-6">
      <PageHeader title="Job queue" description={<>Background work: retrying webhook deliveries and deleting old free samples. A scheduled call to <code>/api/jobs/run</code> runs it every few minutes.</>} />
      <dl className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard icon="bolt" tone="primary" label="Jobs shown" value={String(list.length)} />
        <StatCard icon="check" tone="success" label="Done" value={String(list.filter((j) => j.status === "done").length)} />
        <StatCard icon="sparkles" tone="warning" label="Waiting" value={String(list.filter((j) => j.status === "queued").length)} />
        <StatCard icon="close" tone="danger" label="Failed" value={String(list.filter((j) => j.status === "failed").length)} />
      </dl>
      <p className={`max-w-xl text-sm ${cronReady ? "text-green-700" : "text-amber-700"}`}>
        {cronReady ? "The runner address is switched on (JOBS_RUN_TOKEN is set)." : "The runner address is off: set JOBS_RUN_TOKEN (16 or more characters) on the server, then add a cron job on Hostinger that calls /api/jobs/run with it. Run now below works without it."}
      </p>
      <RunNowForm />
      <TableCard title="Jobs">
      {list.length === 0 ? <p className="px-6 py-5 text-[0.9375rem] text-muted">No jobs yet.</p> : (
        <table className="w-full text-start text-sm">
          <thead><tr><th>Created</th><th>Job</th><th>State</th><th>Tries</th><th>Detail</th><th /></tr></thead>
          <tbody>
            {list.map((j) => (
              <tr key={j.id} className="border-b border-neutral-100 align-top">
                <td>{formatDate(j.createdAt, locale, true)}</td><td>{isJobType(j.type) ? JOB_TYPES[j.type] : j.type}</td>
                <td><StatusBadge status={j.status} label={STATUS[j.status]} /></td><td>{j.tries} of {j.maxTries}</td><td>{j.lastError ?? ""}</td>
                <td className="space-x-3">{j.status === "failed" || j.status === "cancelled" ? <RetryJob id={j.id} /> : null}{j.status === "queued" ? <CancelJob id={j.id} /> : null}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      </TableCard>
    </div>
  );
}
