import { AddSuppressionForm, RemoveSuppressionForm } from "@/components/email-admin-forms";
import { requireMaster } from "@/core/auth/require-master";
import { getRequestTenant } from "@/core/auth/request-context";
import { getDb } from "@/core/db/client";
import { listOptins } from "@/core/email/optins";
import { listSuppressions } from "@/core/email/suppression";
import { formatDate, getLocale } from "@/core/settings/locale";

const REASON: Record<string, string> = { bounce: "Bounced", complaint: "Complaint", manual: "Added by hand" };

export default async function ConsentLogPage() {
  await requireMaster();
  const { tenant } = await getRequestTenant();
  const db = getDb();
  const [optins, suppressed, locale] = await Promise.all([listOptins(db, tenant.id, 500), listSuppressions(db, tenant.id), getLocale(db, tenant.id)]);
  const day = (d: Date | null | undefined) => (d ? formatDate(d, locale) : "");
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Consent log and suppression</h1>
        <a href="/admin/optins/export" className="rounded border border-neutral-300 px-3 py-1 text-sm hover:bg-neutral-100">Export CSV</a>
      </div>
      <section className="space-y-3">
        <h2 className="font-medium">Suppression list</h2>
        <p className="max-w-xl text-sm text-neutral-600">Marketing email is never sent to these addresses. Sign-in links and receipts still go out, except to addresses that bounced or complained.</p>
        <AddSuppressionForm />
        {suppressed.length === 0 ? <p className="text-sm text-neutral-600">No suppressed addresses.</p> : (
          <table className="w-full max-w-4xl text-start text-sm">
            <thead><tr className="border-b border-neutral-200 text-neutral-500"><th className="py-2 pe-4 font-medium">Email</th><th className="py-2 pe-4 font-medium">Reason</th><th className="py-2 pe-4 font-medium">Note</th><th className="py-2 pe-4 font-medium">Added</th><th className="py-2" /></tr></thead>
            <tbody>
              {suppressed.map((s) => (
                <tr key={s.id} className="border-b border-neutral-100">
                  <td className="py-2 pe-4">{s.email}</td><td className="py-2 pe-4">{REASON[s.reason] ?? s.reason}</td><td className="py-2 pe-4">{s.note ?? ""}</td><td className="py-2 pe-4">{day(s.createdAt)}</td>
                  <td className="py-2"><RemoveSuppressionForm id={s.id} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
      <section className="space-y-3">
        <h2 className="font-medium">Consent log</h2>
        {optins.length === 0 ? <p className="text-sm text-neutral-600">No sign-ups with consent yet.</p> : (
          <table className="w-full max-w-5xl text-start text-sm">
            <thead><tr className="border-b border-neutral-200 text-neutral-500">
              <th className="py-2 pe-4 font-medium">Email</th><th className="py-2 pe-4 font-medium">Status</th><th className="py-2 pe-4 font-medium">Wording shown</th><th className="py-2 pe-4 font-medium">Source</th><th className="py-2 pe-4 font-medium">Asked</th><th className="py-2 pe-4 font-medium">Confirmed</th><th className="py-2 font-medium">Unsubscribed</th>
            </tr></thead>
            <tbody>
              {optins.map((r) => (
                <tr key={r.id} className="border-b border-neutral-100 align-top">
                  <td className="py-2 pe-4">{r.email}</td>
                  <td className="py-2 pe-4">{r.optedOutAt ? "Unsubscribed" : r.confirmedAt ? "Subscribed" : "Pending"}</td>
                  <td className="py-2 pe-4 max-w-xs">{r.consentText}</td><td className="py-2 pe-4">{r.source}</td>
                  <td className="py-2 pe-4">{day(r.createdAt)}</td><td className="py-2 pe-4">{day(r.confirmedAt)}</td><td className="py-2">{day(r.optedOutAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}
