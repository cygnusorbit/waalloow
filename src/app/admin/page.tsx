import Link from "next/link";
import { count } from "drizzle-orm";
import { redirect } from "next/navigation";
import { requireAdminUser } from "@/core/auth/require-staff";
import { platformManifest } from "@/core/modules/core";
import { areasOf, roleCanOpen } from "@/core/staff/roles";
import { getRequestTenant } from "@/core/auth/request-context";
import { parseSecretsKey } from "@/core/crypto/secrets";
import { getDb } from "@/core/db/client";
import { tenants, user } from "@/core/db/schema";
import { getAlerts, getDashboard, RANGES } from "@/core/insights/insights";
import { formatPrice } from "@/core/plans/price";
import { Banner } from "@/components/ui/banner";
import { PageHeader } from "@/components/ui/page-header";
import { StatCard } from "@/components/ui/stat-card";

export default async function AdminDashboard({ searchParams }: { searchParams: Promise<{ days?: string }> }) {
  const admin = await requireAdminUser();
  if (!admin.master && !areasOf(admin.role).includes("finance")) {
    // Staff without the finance role land on the first page their role may open.
    const first = platformManifest.menu.find((i) => i.surface === "admin" && roleCanOpen(admin.role, i.key));
    redirect(first?.href ?? "/login?error=not-allowed");
  }
  const q = await searchParams;
  const days = RANGES.find((d) => String(d) === q.days) ?? 30;
  const { tenant } = await getRequestTenant();
  const db = getDb();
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
        <StatCard icon="dollar" tone="success" label="Revenue" value={d.revenue.length ? d.revenue.map((r) => formatPrice(r.total, r.currency)).join(" + ") : "0"} note={`${d.paidOrders} paid orders, ${d.refundedOrders} refunded`} />
        <StatCard icon="users" tone="primary" label="New customers" value={String(d.newCustomers)} />
        <StatCard icon="card" tone="info" label="Active paid plans" value={String(d.activePaidPlans)} />
        <StatCard icon="bolt" tone="warning" label="Credits spent" value={String(d.creditsSpent)} note={`${d.creditsBought} bought`} />
        <StatCard icon="cpu" tone="danger" label="AI cost" value={formatPrice(d.aiCost.total, d.aiCost.currency)} note={`${d.aiCost.calls} calls, ${d.aiCost.failed} failed`} />
        <StatCard icon="building" tone="primary" label="Tenants and users" value={`${t?.n ?? 0} / ${u?.n ?? 0}`} />
      </dl>
      {d.truncated ? <p className="text-xs text-warning-ink">Some numbers cover only the newest 20,000 rows.</p> : null}
    </div>
  );
}
