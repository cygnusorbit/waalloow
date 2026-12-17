import { setRoleAction } from "@/core/customers/actions";
import { removeStaffAction, setStaffRoleAction } from "@/core/staff/actions";
import { listStaff, STAFF_ROLES } from "@/core/staff/roles";
import { listCustomers } from "@/core/customers/people";
import { requireMaster } from "@/core/auth/require-master";
import { getRequestTenant } from "@/core/auth/request-context";
import { getDb } from "@/core/db/client";
import { inputClass } from "@/components/auth-form-styles";
import { SelectField } from "@/components/platform-settings-forms";
import { buttonStyles } from "@/components/ui/button";
import { CustomerPicker } from "@/components/ui/customer-picker";
import { FormCard } from "@/components/ui/form-card";
import { PageHeader } from "@/components/ui/page-header";
import { TableCard } from "@/components/ui/table-card";
import { DataList } from "@/components/ui/data-list";
import { paramsOf } from "@/core/list-query";
import { Tabs } from "@/components/ui/tabs";
import { PersonCell } from "@/components/ui/avatar";

const ROLE_HELP = "Owner and admin run the site; staff help with support; member is an ordinary customer.";
const TABS = [
  { key: "people", label: "People with a role" },
  { key: "give-role", label: "Give someone a role" },
  { key: "admin-roles", label: "Admin roles" },
  { key: "give-admin", label: "Give an admin role" },
] as const;
const CUSTOMER_ROLES = ["owner", "admin", "staff", "member"].map((r) => ({ value: r, label: r }));

export default async function StaffPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const session = await requireMaster();
  const { tenant } = await getRequestTenant();
  const raw = await searchParams;
  const search = paramsOf(raw);
  const msg = search.get("msg") ?? undefined;
  const asked = search.get("tab") ?? undefined;
  const tab = TABS.find((t) => t.key === asked)?.key ?? "people";
  const adminRoles = await listStaff(getDb(), tenant.id);
  const staff = await listCustomers(getDb(), tenant.id, { roles: ["owner", "admin", "staff"] });
  return (
    <div className="space-y-6">
      <PageHeader title="Staff and roles" description={<>{ROLE_HELP} The Master login is set up separately and is not changed here.</>} />
      {msg ? <p role="status" className="rounded-md border border-line bg-shell px-4 py-3 text-[0.9375rem] text-ink">{msg}</p> : null}
      <Tabs label="Staff sections" items={TABS.map((t) => ({ label: t.label, href: `/admin/staff?tab=${t.key}`, active: t.key === tab }))} />
      {tab === "people" ? (
      <DataList
        base="/admin/staff" hidden={{ tab: "people" }} search={search} title="People with a role" noun="people" searchLabel="Search people" filename="people-with-a-role" empty="Nobody has a role yet."
        rows={staff} rowKey={(p) => p.id} rowLabel={(p) => p.email} searchText={(p) => [p.email, p.role]}
        columns={[
          { head: "Email", cell: (p) => <PersonCell name={p.email} /> },
          { head: "Role", cell: (p) => p.role },
          { head: "Change", actions: true, cell: (p) => (p.id === session.user.id ? <span className="text-[0.8125rem] text-muted">You</span> : (
            <form action={setRoleAction} className="flex items-center gap-2">
              <input type="hidden" name="userId" value={p.id} />
              <select name="role" defaultValue={p.role} aria-label={`Role for ${p.email}`} className={`${inputClass} w-auto`}>{CUSTOMER_ROLES.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}</select>
              <button type="submit" className={buttonStyles("secondary", "sm")}>Save</button>
            </form>
          )) },
        ]}
      />
      ) : null}
      {tab === "give-role" ? (
      <form action={setRoleAction}>
        <FormCard title="Give someone a role" messages={<p className="text-[0.8125rem] text-muted">They must already have signed up.</p>}>
          <CustomerPicker />
          <SelectField label="Role" name="role" defaultValue="staff" options={CUSTOMER_ROLES} />
        </FormCard>
      </form>
      ) : null}
      {tab === "admin-roles" ? (
        <TableCard title="Admin roles" subtitle="An admin role lets a customer open part of /admin with their own sign-in. Plans, payments, settings, integrations and View as customer stay with the Master.">
          <ul className="list-disc px-6 py-4 ps-11 text-[0.9375rem] text-ink">
            {Object.entries(STAFF_ROLES).map(([k, r]) => <li key={k}><strong className="font-medium">{r.label}</strong>: {r.help}</li>)}
          </ul>
          {adminRoles.length === 0 ? <p className="border-t border-line px-6 py-5 text-[0.9375rem] text-muted">No admin roles given yet.</p> : (
            <table className="w-full border-t border-line text-start text-sm">
              <thead><tr><th>Email</th><th>Admin role</th><th /></tr></thead>
              <tbody>
                {adminRoles.map((a) => (
                  <tr key={a.id}>
                    <td>{a.email}</td><td>{a.role}</td>
                    <td><form action={removeStaffAction}><input type="hidden" name="userId" value={a.userId} /><button type="submit" className={buttonStyles("secondary", "sm")}>Remove role</button></form></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </TableCard>
      ) : null}
      {tab === "give-admin" ? (
        <form action={setStaffRoleAction}>
          <FormCard title="Give an admin role" button="Save admin role">
            <CustomerPicker />
            <SelectField label="Admin role" name="role" defaultValue="support" options={Object.keys(STAFF_ROLES).map((k) => ({ value: k, label: k }))} />
          </FormCard>
        </form>
      ) : null}
    </div>
  );
}
