import { requireMaster } from "@/core/auth/require-master";
import { getRequestTenant } from "@/core/auth/request-context";
import { getDb } from "@/core/db/client";
import { listOptins } from "@/core/email/optins";

export default async function OptinsPage() {
  await requireMaster();
  const { tenant } = await getRequestTenant();
  const rows = await listOptins(getDb(), tenant.id);
  const active = rows.filter((r) => !r.optedOutAt && r.confirmedAt).length;
  const pending = rows.filter((r) => !r.optedOutAt && !r.confirmedAt).length;
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Email opt-ins</h1>
        <a href="/admin/optins/export" className="rounded border border-neutral-300 px-3 py-1 text-sm hover:bg-neutral-100">Export CSV</a>
      </div>
      <p className="text-sm text-neutral-600">{active} subscribed, {pending} waiting for the first sign-in link click, {rows.length - active - pending} unsubscribed (latest {rows.length}). Only subscribed people get marketing or go to GoHighLevel.</p>
      {rows.length === 0 ? <p className="text-sm text-neutral-600">No sign-ups with consent yet.</p> : (
        <table className="w-full max-w-4xl text-start text-sm">
          <thead><tr className="border-b border-neutral-200 text-neutral-500">
            <th className="py-2 pe-4 font-medium">Email</th><th className="py-2 pe-4 font-medium">Status</th><th className="py-2 pe-4 font-medium">Source</th><th className="py-2 font-medium">Date</th>
          </tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} className="border-b border-neutral-100">
                <td className="py-2 pe-4">{r.email}</td>
                <td className="py-2 pe-4">{r.optedOutAt ? "Unsubscribed" : r.confirmedAt ? "Subscribed" : "Pending"}</td>
                <td className="py-2 pe-4">{r.source}</td>
                <td className="py-2">{r.createdAt.toISOString().slice(0, 10)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
