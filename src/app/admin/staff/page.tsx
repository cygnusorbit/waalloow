import { setRoleAction } from "@/core/customers/actions";
import { removeStaffAction, setStaffRoleAction } from "@/core/staff/actions";
import { listStaff, STAFF_ROLES } from "@/core/staff/roles";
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
  const adminRoles = await listStaff(getDb(), tenant.id);
  const staff = await listCustomers(getDb(), tenant.id, { roles: ["owner", "admin", "staff"] });
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Staff and roles</h1>
        <p className="mt-1 max-w-xl text-sm text-neutral-600">{ROLE_HELP} The Master login is set up separately and is not changed here.</p>
      </div>
      {msg ? <p role="status" className="max-w-xl rounded border border-neutral-200 bg-neutral-50 px-3 py-2 text-sm">{msg}</p> : null}
      <table className="w-full max-w-3xl text-start text-sm">
        <thead><tr className="border-b border-neutral-200 text-xs uppercase text-neutral-500"><th className="py-2 pe-4">Email</th><th className="py-2 pe-4">Role</th><th className="py-2">Change</th></tr></thead>
        <tbody>
          {staff.map((p) => (
            <tr key={p.id} className="border-b border-neutral-100">
              <td className="py-2 pe-4">{p.email}</td>
              <td className="py-2 pe-4">{p.role}</td>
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
      <section id="admin-roles" className="space-y-3">
        <h2 className="text-lg font-semibold">Admin roles</h2>
        <p className="max-w-xl text-sm text-neutral-600">An admin role lets a customer open part of /admin with their own sign-in. Plans, payments, settings, integrations and View as customer stay with the Master.</p>
        <ul className="max-w-xl list-disc ps-5 text-sm text-neutral-700">
          {Object.entries(STAFF_ROLES).map(([k, r]) => <li key={k}><strong>{r.label}</strong>: {r.help}</li>)}
        </ul>
        {adminRoles.length === 0 ? <p className="text-sm text-neutral-600">No admin roles given yet.</p> : (
          <table className="w-full max-w-3xl text-start text-sm">
            <thead><tr className="border-b border-neutral-200 text-xs uppercase text-neutral-500"><th className="py-2 pe-4">Email</th><th className="py-2 pe-4">Admin role</th><th /></tr></thead>
            <tbody>
              {adminRoles.map((a) => (
                <tr key={a.id} className="border-b border-neutral-100">
                  <td className="py-2 pe-4">{a.email}</td><td className="py-2 pe-4">{a.role}</td>
                  <td className="py-2"><form action={removeStaffAction}><input type="hidden" name="userId" value={a.userId} /><button type="submit" className={smallButton}>Remove role</button></form></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <form action={setStaffRoleAction} className="flex max-w-2xl flex-wrap items-end gap-3">
          <label className="text-sm font-medium">Customer email<input name="email" type="email" required className={`${inputClass} mt-1`} /></label>
          <label className="text-sm font-medium">Admin role<select name="role" defaultValue="support" className={`${inputClass} mt-1`}>{Object.keys(STAFF_ROLES).map((k) => <option key={k} value={k}>{k}</option>)}</select></label>
          <button type="submit" className={`${buttonClass} w-auto`}>Save admin role</button>
        </form>
      </section>
    </div>
  );
}
