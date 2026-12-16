import { CancelJob, RetryJob, RunNowForm } from "@/components/ops-forms";
import { requireMaster } from "@/core/auth/require-master";
import { getRequestTenant } from "@/core/auth/request-context";
import { getDb } from "@/core/db/client";
import { isJobType, JOB_TYPES, listJobs } from "@/core/jobs/jobs";
import { formatDate, getLocale } from "@/core/settings/locale";

const STATUS = { queued: "Waiting", running: "Running", done: "Done", failed: "Failed", cancelled: "Cancelled" } as const;

export default async function JobQueuePage() {
  await requireMaster();
  const { tenant } = await getRequestTenant();
  const db = getDb();
  const [list, locale] = await Promise.all([listJobs(db, tenant.id), getLocale(db, tenant.id)]);
  const cronReady = Boolean(process.env.JOBS_RUN_TOKEN && process.env.JOBS_RUN_TOKEN.length >= 16);
  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-semibold">Job queue</h1>
        <p className="mt-1 max-w-xl text-sm text-neutral-600">Background work: retrying webhook deliveries and deleting old free samples. A scheduled call to <code>/api/jobs/run</code> runs it every few minutes.</p>
      </div>
      <p className={`max-w-xl text-sm ${cronReady ? "text-green-700" : "text-amber-700"}`}>
        {cronReady ? "The runner address is switched on (JOBS_RUN_TOKEN is set)." : "The runner address is off: set JOBS_RUN_TOKEN (16 or more characters) on the server, then add a cron job on Hostinger that calls /api/jobs/run with it. Run now below works without it."}
      </p>
      <RunNowForm />
      {list.length === 0 ? <p className="text-sm text-neutral-600">No jobs yet.</p> : (
        <table className="w-full max-w-5xl text-start text-sm">
          <thead><tr className="border-b border-neutral-200 text-neutral-500"><th className="py-2 pe-4 font-medium">Created</th><th className="py-2 pe-4 font-medium">Job</th><th className="py-2 pe-4 font-medium">State</th><th className="py-2 pe-4 font-medium">Tries</th><th className="py-2 pe-4 font-medium">Detail</th><th className="py-2 font-medium" /></tr></thead>
          <tbody>
            {list.map((j) => (
              <tr key={j.id} className="border-b border-neutral-100 align-top">
                <td className="py-2 pe-4">{formatDate(j.createdAt, locale, true)}</td><td className="py-2 pe-4">{isJobType(j.type) ? JOB_TYPES[j.type] : j.type}</td>
                <td className="py-2 pe-4">{STATUS[j.status]}</td><td className="py-2 pe-4">{j.tries} of {j.maxTries}</td><td className="py-2 pe-4">{j.lastError ?? ""}</td>
                <td className="space-x-3 py-2">{j.status === "failed" || j.status === "cancelled" ? <RetryJob id={j.id} /> : null}{j.status === "queued" ? <CancelJob id={j.id} /> : null}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
