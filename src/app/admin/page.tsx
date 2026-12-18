import Link from "next/link";
import { count } from "drizzle-orm";
import { redirect } from "next/navigation";
import { requireAdminUser } from "@/core/auth/require-staff";
import { platformManifest } from "@/core/modules/core";
import { canOpenItem } from "@/core/staff/permissions";
import { loadGrid } from "@/core/staff/permission-store";
import { getPlatformTenantId } from "@/core/tenancy/platform";
import { getRequestTenant } from "@/core/auth/request-context";
import { parseSecretsKey } from "@/core/crypto/secrets";
import { getDb } from "@/core/db/client";
import { tenants, user } from "@/core/db/schema";
import { getAlerts, getDashboard, RANGES } from "@/core/insights/insights";
import { formatPrice } from "@/core/plans/price";
import { Banner } from "@/components/ui/banner";
import { PageHeader } from "@/components/ui/page-header";
import { StatCard } from "@/components/ui/stat-card";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { AreaSparkline, BarChart, Donut, ListRow, ProgressBar, RadialGauge } from "@/components/ui/charts";
import { getMoneyFormat } from "@/core/settings/money-format";

export default async function AdminDashboard({ searchParams }: { searchParams: Promise<{ days?: string }> }) {
  const admin = await requireAdminUser();
  const platformId = await getPlatformTenantId(getDb());
  const grid = platformId ? await loadGrid(getDb(), platformId) : new Map();
  if (!admin.master && !canOpenItem(grid, admin.role, "admin.dashboard")) {
    // Staff who may not open the Dashboard land on the first page their role may open.
    const first = platformManifest.menu.find((i) => i.surface === "admin" && canOpenItem(grid, admin.role, i.key));
    redirect(first?.href ?? "/login?error=not-allowed");
  }
  const q = await searchParams;
  const days = RANGES.find((d) => String(d) === q.days) ?? 30;
  const { tenant } = await getRequestTenant();
  const db = getDb();
  const fmt = await getMoneyFormat(db, tenant.id);
  const [d, alerts, [t], [u]] = await Promise.all([
    getDashboard(db, tenant.id, days),
    getAlerts(db, tenant.id, parseSecretsKey(process.env.SECRETS_KEY)),
    db.select({ n: count() }).from(tenants),
    db.select({ n: count() }).from(user),
  ]);
  return (
    <div className="space-y-6">
      <PageHeader
        title="Dashboard"
        actions={
          <nav aria-label="Period" className="inline-flex rounded-md border border-line bg-card p-0.5 text-sm">
            {RANGES.map((r) => (
              <Link
                key={r}
                href={`/admin?days=${r}`}
                aria-current={r === days ? "page" : undefined}
                className={r === days ? "rounded bg-primary px-3 py-1.5 font-medium text-primary-fg" : "rounded px-3 py-1.5 text-muted hover:text-ink"}
              >
                Last {r} days
              </Link>
            ))}
          </nav>
        }
      />
      {alerts.length ? (
        <Banner tone="warning" role="alert">
          <ul className="space-y-1">
            {alerts.map((a) => <li key={a.key}>{a.text} <Link href={a.href} className="font-medium underline">Open</Link></li>)}
          </ul>
        </Banner>
      ) : null}
      <dl className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
        <StatCard icon="dollar" tone="success" label="Revenue" value={d.revenue.length ? d.revenue.map((r) => formatPrice(r.total, r.currency, fmt)).join(" + ") : "0"} note={`${d.paidOrders} paid orders, ${d.refundedOrders} refunded`} />
        <StatCard icon="users" tone="primary" label="New customers" value={String(d.newCustomers)} />
        <StatCard icon="card" tone="info" label="Active paid plans" value={String(d.activePaidPlans)} />
        <StatCard icon="bolt" tone="warning" label="Credits spent" value={String(d.creditsSpent)} note={`${d.creditsBought} bought`} />
        <StatCard icon="cpu" tone="danger" label="AI cost" value={formatPrice(d.aiCost.total, d.aiCost.currency, fmt)} note={`${d.aiCost.calls} calls, ${d.aiCost.failed} failed`} />
        <StatCard icon="building" tone="primary" label="Tenants and users" value={`${t?.n ?? 0} / ${u?.n ?? 0}`} />
      </dl>
      <div className="grid gap-5 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader title="Earning reports" subtitle={`Paid orders over the last ${days} days`} />
          <CardBody className="pt-0">
            <BarChart title={`Paid orders per period, last ${days} days`} data={d.series.map((b) => ({ label: b.start.toLocaleDateString("en", { day: "numeric", month: "short" }), value: b.paidOrders }))} />
            <dl className="mt-5 grid gap-3 sm:grid-cols-3">
              <div className="rounded-md border border-line p-3"><dt className="text-[0.8125rem] text-muted">Paid orders</dt><dd className="text-lg font-medium text-ink">{d.paidOrders}</dd></div>
              <div className="rounded-md border border-line p-3"><dt className="text-[0.8125rem] text-muted">Refunded</dt><dd className="text-lg font-medium text-ink">{d.refundedOrders}</dd></div>
              <div className="rounded-md border border-line p-3"><dt className="text-[0.8125rem] text-muted">Credits bought</dt><dd className="text-lg font-medium text-ink">{d.creditsBought}</dd></div>
            </dl>
          </CardBody>
        </Card>
        <Card>
          <CardHeader title="New customers" subtitle={`Last ${days} days`} />
          <CardBody className="pt-0">
            <p className="text-2xl font-medium text-ink">{d.newCustomers}</p>
            <AreaSparkline tone="success" title={`New customers per period, last ${days} days`} data={d.series.map((b) => b.newCustomers)} />
          </CardBody>
        </Card>
      </div>
      <div className="grid gap-5 lg:grid-cols-3">
        <Card>
          <CardHeader title="Orders" subtitle="Paid against refunded" />
          <CardBody className="pt-0">
            <Donut title="Paid and refunded orders" slices={[{ label: "Paid", value: d.paidOrders, tone: "success" }, { label: "Refunded", value: d.refundedOrders, tone: "danger" }]} centre={<span className="text-xl font-medium text-ink">{d.paidOrders + d.refundedOrders}</span>} />
          </CardBody>
        </Card>
        <Card>
          <CardHeader title="AI calls" subtitle="Calls that worked" />
          <CardBody className="pt-0">
            <RadialGauge title="Share of AI calls that worked" label={`${d.aiCost.calls} calls`} tone="info" value={d.aiCost.calls ? Math.round(((d.aiCost.calls - d.aiCost.failed) / d.aiCost.calls) * 100) : 100} />
          </CardBody>
        </Card>
        <Card>
          <CardHeader title="Credits" subtitle="Spent against bought" />
          <CardBody className="pt-0">
            <ProgressBar label="Spent" tone="warning" value={d.creditsBought ? Math.min(100, Math.round((d.creditsSpent / d.creditsBought) * 100)) : 0} note={`${d.creditsSpent} of ${d.creditsBought} bought`} />
            <ul className="mt-3 divide-y divide-line">
              <ListRow title="Active paid plans" figure={d.activePaidPlans} tone="primary" />
              <ListRow title="Tenants" figure={t?.n ?? 0} tone="info" />
              <ListRow title="Users" figure={u?.n ?? 0} tone="success" />
            </ul>
          </CardBody>
        </Card>
      </div>
      {d.truncated ? <p className="text-xs text-warning-ink">Some numbers cover only the newest 20,000 rows.</p> : null}
    </div>
  );
}
