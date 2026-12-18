import Link from "next/link";
import { deleteCustomerAction, suspendCustomerAction, viewAsCustomerAction } from "@/core/customers/actions";
import { queryCustomers, TENANT_ROLES, type TenantRole } from "@/core/customers/people";
import { customersHref, parseCustomerQuery } from "@/core/customers/query";
import { requireStaffAs } from "@/core/auth/require-staff";
import { getRequestTenant } from "@/core/auth/request-context";
import { getDb } from "@/core/db/client";
import { Badge } from "@/components/ui/badge";
import { buttonStyles } from "@/components/ui/button";
import { ConfirmDelete } from "@/components/ui/confirm-delete";
import { FilterSelect } from "@/components/ui/filter-select";
import { Icon, type IconName } from "@/components/ui/icons";
import { checkboxClass, menuItemClass } from "@/components/ui/menu-styles";
import { ListFooter, ListForms, ListToolbar } from "@/components/ui/list-parts";
import { PageHeader } from "@/components/ui/page-header";
import { PersonCell } from "@/components/ui/avatar";
import { RowMenu } from "@/components/ui/row-menu";
import { SelectAll } from "@/components/ui/select-all";
import { StatCard } from "@/components/ui/stat-card";
import { TableCard } from "@/components/ui/table-card";

const ROLE_LOOK: Record<TenantRole, { icon: IconName; tone: string }> = {
  owner: { icon: "crown", tone: "text-primary" },
  admin: { icon: "settings", tone: "text-danger-ink" },
  staff: { icon: "user-check", tone: "text-info-ink" },
  member: { icon: "user", tone: "text-success-ink" },
};
const iconButton = "inline-flex h-8 w-8 items-center justify-center rounded-md text-muted transition-colors hover:bg-primary/10 hover:text-primary focus-visible:outline-2 focus-visible:outline-primary motion-reduce:transition-none";
const label = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export default async function CustomersPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const admin = await requireStaffAs("admin.customers");
  const { tenant } = await getRequestTenant();
  const raw = await searchParams;
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(raw)) for (const x of [v].flat()) if (x !== undefined) params.append(k, x);
  const query = parseCustomerQuery(params);
  const msg = params.get("msg");
  const { rows, total, page, pages, stats, planChoices } = await queryCustomers(getDb(), tenant.id, query);
  const from = total === 0 ? 0 : (page - 1) * query.per + 1;
  const to = Math.min(total, page * query.per);
  return (
    <div className="space-y-6">
      <PageHeader
        title="All customers"
        description={`Everyone who has an account on this site. ${admin.master ? "Suspending a customer signs them out and blocks sign-in. View as customer opens their app with a banner; it is logged." : "You can look people up here; changes are for the Master."}`}
      />
      {msg ? <p role="status" className="max-w-xl rounded-md border border-line bg-card px-3 py-2 text-sm text-ink">{msg}</p> : null}
      <dl className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard icon="users" tone="primary" label="Customers" value={String(stats.total)} note={`${stats.newThisWeek} joined in the last 7 days`} />
        <StatCard icon="dollar" tone="info" label="Paid customers" value={String(stats.paid)} note="On a plan with a price" />
        <StatCard icon="user-check" tone="success" label="Able to sign in" value={String(stats.active)} note="Not suspended" />
        <StatCard icon="user-x" tone="danger" label="Suspended" value={String(stats.suspended)} note="Signed out and blocked" />
      </dl>
      <TableCard
        title="Filters"
        filters={
          <div className="grid gap-4 md:grid-cols-3">
            <FilterSelect name="role" label="Role" value={query.role ?? ""} allLabel="All roles" options={TENANT_ROLES.map((r) => ({ value: r, label: label(r) }))} />
            <FilterSelect name="plan" label="Plan" value={query.plan ?? ""} allLabel="All plans" options={planChoices.map((p) => ({ value: p.key, label: p.name }))} />
            <FilterSelect name="status" label="Status" value={query.status ?? ""} allLabel="All statuses" options={[{ value: "active", label: "Active" }, { value: "suspended", label: "Suspended" }]} />
          </div>
        }
        toolbar={
          <ListToolbar per={query.per} q={query.q} searchLabel="Search customers" actions={<button type="submit" form="export" className={buttonStyles("secondary", "md")}><Icon name="upload" className="h-4.5 w-4.5" />Export</button>} />
        }
        footer={
          <ListFooter from={from} to={to} total={total} noun="customers" page={page} pages={pages} hrefFor={(p) => customersHref(query, p)} />
        }
      >
        {rows.length === 0 ? <p className="px-6 py-5 text-[0.9375rem] text-muted">No customers found.</p> : (
          <table className="w-full text-start text-sm">
            <thead>
              <tr>
                <th className="w-10"><SelectAll form="export" label="Select all customers on this page" /></th>
                <th>Customer</th><th>Role</th><th>Plan</th><th>Billing</th><th>Credits</th><th>Status</th><th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((c) => {
                const who = c.name || c.email;
                const look = ROLE_LOOK[c.role];
                return (
                  <tr key={c.id} className="align-middle">
                    <td><input type="checkbox" name="id" value={c.id} form="export" aria-label={`Select ${who}`} className={checkboxClass} /></td>
                    <td><PersonCell name={who} line={c.name ? c.email : undefined} /></td>
                    <td><span className="inline-flex items-center gap-2"><span className={look.tone}><Icon name={look.icon} /></span>{label(c.role)}</span></td>
                    <td>{c.plan.name}</td>
                    <td className="text-muted">{c.plan.billing ?? "—"}</td>
                    <td>{c.credits}</td>
                    <td><Badge tone={c.banned ? "danger" : "success"}>{c.banned ? "Suspended" : "Active"}</Badge></td>
                    <td>
                      {c.id === admin.session.user.id ? <span className="text-xs text-muted">You</span> : !admin.master ? <span className="text-xs text-muted">Read only</span> : (
                        <div className="flex items-center gap-1">
                          <ConfirmDelete icon name={who} label="Delete" warning="Their backdrops, files, credits and plan are deleted. Orders and invoices are kept." onDelete={deleteCustomerAction.bind(null, c.id)} />
                          {!c.banned ? (
                            <form action={viewAsCustomerAction}><input type="hidden" name="userId" value={c.id} /><button type="submit" aria-label={`View as customer: ${who}`} title="View as customer" className={iconButton}><Icon name="eye" /></button></form>
                          ) : null}
                          <RowMenu label={`More actions for ${who}`}>
                            <form action={suspendCustomerAction}><input type="hidden" name="userId" value={c.id} /><input type="hidden" name="suspended" value={c.banned ? "0" : "1"} /><button type="submit" role="menuitem" className={menuItemClass}>{c.banned ? "Allow sign-in" : "Suspend"}</button></form>
                            <Link href="/admin/credits?tab=give" role="menuitem" className={menuItemClass}>Add credits</Link>
                          </RowMenu>
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </TableCard>
      <ListForms action="/admin/customers" />
      <form id="export" method="get" action="/admin/customers/export">
        {query.q ? <input type="hidden" name="q" value={query.q} /> : null}
        {query.role ? <input type="hidden" name="role" value={query.role} /> : null}
        {query.plan ? <input type="hidden" name="plan" value={query.plan} /> : null}
        {query.status ? <input type="hidden" name="status" value={query.status} /> : null}
      </form>
    </div>
  );
}
