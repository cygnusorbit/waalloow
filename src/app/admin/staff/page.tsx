import { setRoleAction } from "@/core/customers/actions";
import { listCustomers } from "@/core/customers/people";
import { requireMaster } from "@/core/auth/require-master";
import { getRequestTenant } from "@/core/auth/request-context";
import { getDb } from "@/core/db/client";
import { buttonClass, inputClass } from "@/components/auth-form-styles";

const smallButton = "rounded border border-neutral-300 px-2 py-1 text-xs font-medium hover:bg-neutral-100";
const ROLE_HELP = "Owner and admin run the site; staff help with support; member is an ordinary customer.";

export default async function StaffPage({ searchParams }: { searchParams: Promise<{ msg?: string }> }) {
  const session = await requireMaster();
  const { tenant } = await getRequestTenant();
  const { msg } = await searchParams;
  const staff = await listCustomers(getDb(), tenant.id, { roles: ["owner", "admin", "staff"] });
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Staff and roles</h1>
        <p className="mt-1 max-w-xl text-sm text-neutral-600">{ROLE_HELP} The Master login is set up separately and is not changed here.</p>
      </div>
      {msg ? <p role="status" className="max-w-xl rounded border border-neutral-200 bg-neutral-50 px-3 py-2 text-sm">{msg}</p> : null}
      <table className="w-full max-w-3xl text-left text-sm">
        <thead><tr className="border-b border-neutral-200 text-xs uppercase text-neutral-500"><th className="py-2 pr-4">Email</th><th className="py-2 pr-4">Role</th><th className="py-2">Change</th></tr></thead>
        <tbody>
          {staff.map((p) => (
            <tr key={p.id} className="border-b border-neutral-100">
              <td className="py-2 pr-4">{p.email}</td>
              <td className="py-2 pr-4">{p.role}</td>
              <td className="py-2">
                {p.id === session.user.id ? <span className="text-xs text-neutral-500">You</span> : (
                  <form action={setRoleAction} className="flex gap-2">
                    <input type="hidden" name="userId" value={p.id} />
                    <select name="role" defaultValue={p.role} aria-label={`Role for ${p.email}`} className="rounded border border-neutral-300 px-2 py-1 text-xs"><option value="owner">owner</option><option value="admin">admin</option><option value="staff">staff</option><option value="member">member</option></select>
                    <button type="submit" className={smallButton}>Save</button>
                  </form>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Give someone a role</h2>
        <form action={setRoleAction} className="flex max-w-2xl flex-wrap items-end gap-3">
          <label className="text-sm font-medium">Customer email<input name="email" type="email" required className={`${inputClass} mt-1`} /></label>
          <label className="text-sm font-medium">Role<select name="role" defaultValue="staff" className={`${inputClass} mt-1`}><option value="owner">owner</option><option value="admin">admin</option><option value="staff">staff</option><option value="member">member</option></select></label>
          <button type="submit" className={`${buttonClass} w-auto`}>Save</button>
        </form>
        <p className="text-sm text-neutral-600">They must already have signed up.</p>
      </section>
    </div>
  );
}
