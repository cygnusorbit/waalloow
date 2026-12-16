import Link from "next/link";
import { suspendCustomerAction, viewAsCustomerAction } from "@/core/customers/actions";
import { listCustomers } from "@/core/customers/people";
import { requireStaffAs } from "@/core/auth/require-staff";
import { getRequestTenant } from "@/core/auth/request-context";
import { getDb } from "@/core/db/client";
import { formatDate, getLocale } from "@/core/settings/locale";
import { inputClass } from "@/components/auth-form-styles";

const smallButton = "rounded border border-neutral-300 px-2 py-1 text-xs font-medium hover:bg-neutral-100";

export default async function CustomersPage({ searchParams }: { searchParams: Promise<{ q?: string; msg?: string }> }) {
  const admin = await requireStaffAs("support");
  const session = admin.session;
  const { tenant } = await getRequestTenant();
  const { q, msg } = await searchParams;
  const locale = await getLocale(getDb(), tenant.id);
  const customers = await listCustomers(getDb(), tenant.id, { q });
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">All customers</h1>
        <p className="mt-1 max-w-xl text-sm text-neutral-600">Everyone who has an account on this site. {admin.master ? "Suspending a customer signs them out and blocks sign-in. View as customer opens their app with a banner; it is logged." : "You can look people up here; changes are for the Master."}</p>
      </div>
      {msg ? <p role="status" className="max-w-xl rounded border border-neutral-200 bg-neutral-50 px-3 py-2 text-sm">{msg}</p> : null}
      <form method="get" className="flex max-w-md gap-2">
        <input name="q" defaultValue={q ?? ""} placeholder="Search by email or name" aria-label="Search customers" className={inputClass} />
        <button type="submit" className={smallButton}>Search</button>
      </form>
      {customers.length === 0 ? <p className="text-sm text-neutral-600">No customers found.</p> : (
        <table className="w-full text-start text-sm">
          <thead><tr className="border-b border-neutral-200 text-xs uppercase text-neutral-500"><th className="py-2 pe-4">Email</th><th className="py-2 pe-4">Name</th><th className="py-2 pe-4">Role</th><th className="py-2 pe-4">Credits</th><th className="py-2 pe-4">Backdrops</th><th className="py-2 pe-4">Joined</th><th className="py-2">Actions</th></tr></thead>
          <tbody>
            {customers.map((c) => (
              <tr key={c.id} className="border-b border-neutral-100 align-top">
                <td className="py-2 pe-4">{c.email}{c.banned ? <span className="ms-2 rounded bg-red-100 px-1.5 py-0.5 text-xs text-red-700">Suspended</span> : null}</td>
                <td className="py-2 pe-4">{c.name}</td>
                <td className="py-2 pe-4">{c.role}</td>
                <td className="py-2 pe-4">{c.credits}</td>
                <td className="py-2 pe-4">{c.backdrops}</td>
                <td className="py-2 pe-4">{formatDate(c.createdAt, locale)}</td>
                <td className="py-2">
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
    </div>
  );
}
