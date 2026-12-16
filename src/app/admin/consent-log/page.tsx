import { AddSuppressionForm, RemoveSuppressionForm } from "@/components/email-admin-forms";
import { requireMaster } from "@/core/auth/require-master";
import { getRequestTenant } from "@/core/auth/request-context";
import { getDb } from "@/core/db/client";
import { listOptins } from "@/core/email/optins";
import { listSuppressions } from "@/core/email/suppression";
import { formatDate, getLocale } from "@/core/settings/locale";
import { PageHeader } from "@/components/ui/page-header";
import { StatusBadge } from "@/components/ui/status-badge";
import { buttonStyles } from "@/components/ui/button";

const smallButton = buttonStyles("secondary", "sm");

const REASON: Record<string, string> = { bounce: "Bounced", complaint: "Complaint", manual: "Added by hand" };

export default async function ConsentLogPage() {
  await requireMaster();
  const { tenant } = await getRequestTenant();
  const db = getDb();
  const [optins, suppressed, locale] = await Promise.all([listOptins(db, tenant.id, 500), listSuppressions(db, tenant.id), getLocale(db, tenant.id)]);
  const day = (d: Date | null | undefined) => (d ? formatDate(d, locale) : "");
  return (
    <div className="space-y-6">
      <PageHeader title="Consent log and suppression" actions={<a href="/admin/optins/export" className={smallButton}>Export CSV</a>} />
      <section className="space-y-3">
        <h2 className="font-medium">Suppression list</h2>
        <p className="max-w-xl text-sm text-neutral-600">Marketing email is never sent to these addresses. Sign-in links and receipts still go out, except to addresses that bounced or complained.</p>
        <AddSuppressionForm />
        {suppressed.length === 0 ? <p className="text-sm text-neutral-600">No suppressed addresses.</p> : (
          <table className="w-full text-start text-sm">
            <thead><tr><th>Email</th><th>Reason</th><th>Note</th><th>Added</th><th /></tr></thead>
            <tbody>
              {suppressed.map((s) => (
                <tr key={s.id} className="border-b border-neutral-100">
                  <td>{s.email}</td><td>{REASON[s.reason] ?? s.reason}</td><td>{s.note ?? ""}</td><td>{day(s.createdAt)}</td>
                  <td><RemoveSuppressionForm id={s.id} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
      <section className="space-y-3">
        <h2 className="font-medium">Consent log</h2>
        {optins.length === 0 ? <p className="text-sm text-neutral-600">No sign-ups with consent yet.</p> : (
          <table className="w-full text-start text-sm">
            <thead><tr>
              <th>Email</th><th>Status</th><th>Wording shown</th><th>Source</th><th>Asked</th><th>Confirmed</th><th>Unsubscribed</th>
            </tr></thead>
            <tbody>
              {optins.map((r) => (
                <tr key={r.id} className="border-b border-neutral-100 align-top">
                  <td>{r.email}</td>
                  <td><StatusBadge status={r.optedOutAt ? "Unsubscribed" : r.confirmedAt ? "Subscribed" : "Pending"} /></td>
                  <td className="max-w-xs">{r.consentText}</td><td>{r.source}</td>
                  <td>{day(r.createdAt)}</td><td>{day(r.confirmedAt)}</td><td>{day(r.optedOutAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}
