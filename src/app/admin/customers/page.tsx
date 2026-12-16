import Link from "next/link";
import { suspendCustomerAction, viewAsCustomerAction } from "@/core/customers/actions";
import { listCustomers } from "@/core/customers/people";
import { requireStaffAs } from "@/core/auth/require-staff";
import { getRequestTenant } from "@/core/auth/request-context";
import { getDb } from "@/core/db/client";
import { formatDate, getLocale } from "@/core/settings/locale";
import { inputClass } from "@/components/auth-form-styles";
import { Badge } from "@/components/ui/badge";
import { PageHeader } from "@/components/ui/page-header";
import { StatCard } from "@/components/ui/stat-card";
import { PersonCell } from "@/components/ui/avatar";
import { TableCard } from "@/components/ui/table-card";
import { buttonStyles } from "@/components/ui/button";

const smallButton = buttonStyles("secondary", "sm");

export default async function CustomersPage({ searchParams }: { searchParams: Promise<{ q?: string; msg?: string }> }) {
  const admin = await requireStaffAs("support");
  const session = admin.session;
  const { tenant } = await getRequestTenant();
  const { q, msg } = await searchParams;
  const locale = await getLocale(getDb(), tenant.id);
  const customers = await listCustomers(getDb(), tenant.id, { q });
  return (
    <div className="space-y-6">
      <PageHeader
        title="All customers"
        description={`Everyone who has an account on this site. ${admin.master ? "Suspending a customer signs them out and blocks sign-in. View as customer opens their app with a banner; it is logged." : "You can look people up here; changes are for the Master."}`}
      />
      {msg ? <p role="status" className="max-w-xl rounded-md border border-line bg-card px-3 py-2 text-sm text-ink">{msg}</p> : null}
      <dl className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard icon="users" tone="primary" label={q ? "Matching customers" : "Customers"} value={String(customers.length)} />
        <StatCard icon="check" tone="success" label="Able to sign in" value={String(customers.filter((c) => !c.banned).length)} />
        <StatCard icon="close" tone="danger" label="Suspended" value={String(customers.filter((c) => c.banned).length)} />
        <StatCard icon="bolt" tone="warning" label="Credits held" value={String(customers.reduce((n, c) => n + c.credits, 0))} />
      </dl>
      <TableCard
        title="Customers"
        toolbar={
          <form method="get" className="flex w-full max-w-md gap-2">
            <input name="q" defaultValue={q ?? ""} placeholder="Search by email or name" aria-label="Search customers" className={inputClass} />
            <button type="submit" className={buttonStyles("primary", "md")}>Search</button>
          </form>
        }
      >
      {customers.length === 0 ? <p className="px-6 py-5 text-[0.9375rem] text-muted">No customers found.</p> : (
        <table className="w-full text-start text-sm">
          <thead><tr><th>Customer</th><th>Role</th><th>Status</th><th>Credits</th><th>Backdrops</th><th>Joined</th><th>Actions</th></tr></thead>
          <tbody>
            {customers.map((c) => (
              <tr key={c.id} className="border-b border-neutral-100 align-top">
                <td><PersonCell name={c.name || c.email} line={c.email} /></td>
                <td>{c.role}</td>
                <td><Badge tone={c.banned ? "danger" : "success"}>{c.banned ? "Suspended" : "Active"}</Badge></td>
                <td>{c.credits}</td>
                <td>{c.backdrops}</td>
                <td>{formatDate(c.createdAt, locale)}</td>
                <td>
                  {c.id === session.user.id ? <span className="text-xs text-neutral-500">You</span> : !admin.master ? <span className="text-xs text-neutral-500">Read only</span> : (
                    <div className="flex flex-wrap gap-2">
                      {!c.banned ? (
                        <form action={viewAsCustomerAction}><input type="hidden" name="userId" value={c.id} /><button type="submit" className={smallButton}>View as customer</button></form>
                      ) : null}
                      <form action={suspendCustomerAction}><input type="hidden" name="userId" value={c.id} /><input type="hidden" name="suspended" value={c.banned ? "0" : "1"} /><button type="submit" className={smallButton}>{c.banned ? "Allow sign-in" : "Suspend"}</button></form>
                      <Link href="/admin/credits" className={smallButton}>Add credits</Link>
                    </div>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      </TableCard>
    </div>
  );
}
