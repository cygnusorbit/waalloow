import { CancelJob, RetryJob, RunNowForm } from "@/components/ops-forms";
import { ConfirmDelete } from "@/components/ui/confirm-delete";
import { DELETABLE_JOB } from "@/core/ops/delete-records";
import { deleteJobAction } from "@/core/ops/delete-actions";
import { requireMaster } from "@/core/auth/require-master";
import { getRequestTenant } from "@/core/auth/request-context";
import { getDb } from "@/core/db/client";
import { isJobType, JOB_TYPES, listJobs } from "@/core/jobs/jobs";
import { formatDate, getLocale } from "@/core/settings/locale";
import { PageHeader } from "@/components/ui/page-header";
import { DataList } from "@/components/ui/data-list";
import { paramsOf } from "@/core/list-query";
import { StatCard } from "@/components/ui/stat-card";
import { StatusBadge } from "@/components/ui/status-badge";

const STATUS = { queued: "Waiting", running: "Running", done: "Done", failed: "Failed", cancelled: "Cancelled" } as const;

export default async function JobQueuePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireMaster();
  const search = paramsOf(await searchParams);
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
      <p className={`text-[0.9375rem] ${cronReady ? "text-success-ink" : "text-warning-ink"}`}>
        {cronReady ? "The runner address is switched on (JOBS_RUN_TOKEN is set)." : "The runner address is off: set JOBS_RUN_TOKEN (16 or more characters) on the server, then add a cron job on Hostinger that calls /api/jobs/run with it. Run now below works without it."}
      </p>
      <RunNowForm />
      <DataList
        base="/admin/jobs" search={search} title="Jobs" noun="jobs" searchLabel="Search jobs" filename="jobs" empty="No jobs yet."
        rows={list} rowKey={(j) => j.id} rowLabel={(j) => `job ${isJobType(j.type) ? JOB_TYPES[j.type] : j.type}`}
        searchText={(j) => [isJobType(j.type) ? JOB_TYPES[j.type] : j.type, STATUS[j.status], j.lastError]}
        columns={[
          { head: "Created", cell: (j) => formatDate(j.createdAt, locale, true) },
          { head: "Job", cell: (j) => (isJobType(j.type) ? JOB_TYPES[j.type] : j.type) },
          { head: "State", cell: (j) => <StatusBadge status={j.status} label={STATUS[j.status]} /> },
          { head: "Tries", cell: (j) => `${j.tries} of ${j.maxTries}` },
          { head: "Detail", cell: (j) => j.lastError ?? "" },
          { head: "Actions", actions: true, className: "space-x-3 whitespace-nowrap", cell: (j) => (
            <>
              {j.status === "failed" || j.status === "cancelled" ? <RetryJob id={j.id} /> : null}
              {j.status === "queued" ? <CancelJob id={j.id} /> : null}
              {(DELETABLE_JOB as readonly string[]).includes(j.status) ? <ConfirmDelete name="this job" label="Delete job" icon onDelete={deleteJobAction.bind(null, j.id)} /> : null}
            </>
          ) },
        ]}
      />
    </div>
  );
}
