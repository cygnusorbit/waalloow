import { desc, inArray } from "drizzle-orm";
import { AssignPlanForm } from "@/components/assign-plan-form";
import { CancelSubscriptionButton } from "@/components/cancel-subscription-button";
import { requireStaffAs } from "@/core/auth/require-staff";
import { getRequestTenant } from "@/core/auth/request-context";
import { getDb } from "@/core/db/client";
import { user, userSubscriptions } from "@/core/db/schema";
import { scoped } from "@/core/db/scoped";
import { intervalName } from "@/core/plans/interval";
import { creditsLine } from "@/core/plans/plan-credits";
import { formatPrice } from "@/core/plans/price";
import { listPlans } from "@/core/plans/service";
import { listHref, matchesSearch, paginate, parseListQuery } from "@/core/list-query";
import { formatDate, getLocale } from "@/core/settings/locale";
import { getMoneyFormat } from "@/core/settings/money-format";
import { ListFooter, ListForms, ListToolbar } from "@/components/ui/list-parts";
import { ExportCsv } from "@/components/ui/export-csv";
import { RowTick, SelectAll } from "@/components/ui/select-all";
import { PageHeader } from "@/components/ui/page-header";
import { TableCard } from "@/components/ui/table-card";
import { StatCard } from "@/components/ui/stat-card";
import { PersonCell } from "@/components/ui/avatar";
import { StatusBadge } from "@/components/ui/status-badge";

const BASE = "/admin/subscriptions";

export default async function SubscriptionsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const admin = await requireStaffAs("admin.subscriptions");
  const { tenant } = await getRequestTenant();
  const db = getDb();
  const locale = await getLocale(db, tenant.id);
  const fmt = await getMoneyFormat(db, tenant.id);
  const raw = await searchParams;
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(raw)) for (const x of [v].flat()) if (x !== undefined) params.append(k, x);
  const query = parseListQuery(params);
  const allPlans = await listPlans(db);
  const subs = await scoped(db, { tenantId: tenant.id }).select(userSubscriptions).orderBy(desc(userSubscriptions.createdAt)).limit(20000);
  const userIds = [...new Set(subs.map((s) => s.userId))];
  const emailOf = new Map(userIds.length ? (await db.select({ id: user.id, email: user.email }).from(user).where(inArray(user.id, userIds))).map((u) => [u.id, u.email]) : []);
  const people = (userId: string) => emailOf.get(userId) ?? "Deleted customer";
  const planOf = (planId: string) => allPlans.find((p) => p.id === planId);
  const shown = subs.filter((s) => matchesSearch(query.q, people(s.userId), planOf(s.planId)?.name));
  const { rows, total, page, pages, from, to } = paginate(shown, query);
  const sellable = allPlans.filter((p) => p.status !== "retired");
  return (
    <div className="space-y-6">
      <PageHeader title="Subscriptions" description="Who is on which plan. Customers with no live subscription are on the free plan." />
      <dl className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard icon="card" tone="primary" label="Subscriptions shown" value={String(subs.length)} />
        <StatCard icon="check" tone="success" label="Active" value={String(subs.filter((s) => s.status === "active").length)} />
        <StatCard icon="bolt" tone="warning" label="Past due" value={String(subs.filter((s) => s.status === "past_due").length)} />
      </dl>
      {admin.master ? <AssignPlanForm plans={sellable.map((p) => ({ id: p.id, name: `${p.name} | ${intervalName(p.billingInterval)} | ${creditsLine(p.entitlements)}` }))} /> : null}
      <TableCard
        title="Plans in use"
        toolbar={<ListToolbar per={query.per} q={query.q} searchLabel="Search subscriptions" actions={<ExportCsv filename="subscriptions" />} />}
        footer={<ListFooter from={from} to={to} total={total} noun="subscriptions" page={page} pages={pages} hrefFor={(p) => listHref(BASE, query, p)} />}
      >
      <table className="w-full text-start text-sm">
        <thead><tr><th className="w-10"><SelectAll label="Select all subscriptions on this page" /></th><th>Customer</th><th>Plan</th><th>Status</th><th>Source</th><th>Paid until</th><th /></tr></thead>
        <tbody>
          {rows.length === 0 ? <tr><td colSpan={7} className="px-6 py-3 text-muted">{subs.length === 0 ? "No subscriptions yet." : "No subscriptions found."}</td></tr> : null}
          {rows.map((s) => {
            const plan = planOf(s.planId);
            return (
              <tr key={s.id} className="border-t border-neutral-200">
                    <td><RowTick label={`Select subscription ${s.id}`} /></td>
                <td><PersonCell name={people(s.userId)} /></td>
                <td>{plan ? `${plan.name} · ${formatPrice(plan.priceAmount, plan.priceCurrency, fmt)}` : "Unknown"}</td>
                <td><StatusBadge status={s.status} label={s.status === "past_due" ? `Past due${s.graceUntil ? `, plan runs to ${formatDate(s.graceUntil, locale)}` : ""}` : s.status} /></td>
                <td>{s.source}</td>
                <td>{s.currentPeriodEnd ? formatDate(s.currentPeriodEnd, locale) : "No end"}</td>
                <td>{admin.master && (s.status === "active" || s.status === "past_due") ? <CancelSubscriptionButton id={s.id} label={people(s.userId)} /> : null}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      </TableCard>
      <ListForms action={BASE} />
    </div>
  );
}
