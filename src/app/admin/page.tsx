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

const Card = ({ label, value, note }: { label: string; value: string; note?: string }) => (
  <div className="rounded-lg border border-neutral-200 p-4">
    <dt className="text-sm text-neutral-500">{label}</dt>
    <dd className="text-2xl font-semibold">{value}</dd>
    {note ? <p className="mt-1 text-xs text-neutral-500">{note}</p> : null}
  </div>
);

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
      <h1 className="text-2xl font-semibold">Dashboard</h1>
      {alerts.length ? (
        <ul role="alert" className="max-w-2xl space-y-1 rounded border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
          {alerts.map((a) => <li key={a.key}>{a.text} <Link href={a.href} className="font-medium underline">Open</Link></li>)}
        </ul>
      ) : null}
      <nav aria-label="Period" className="flex gap-3 text-sm">
        {RANGES.map((r) => <Link key={r} href={`/admin?days=${r}`} aria-current={r === days ? "page" : undefined} className={r === days ? "font-semibold underline" : "underline"}>Last {r} days</Link>)}
      </nav>
      <dl className="grid max-w-3xl grid-cols-2 gap-4 md:grid-cols-3">
        <Card label="Revenue" value={d.revenue.length ? d.revenue.map((r) => formatPrice(r.total, r.currency)).join(" + ") : "0"} note={`${d.paidOrders} paid orders, ${d.refundedOrders} refunded`} />
        <Card label="New customers" value={String(d.newCustomers)} />
        <Card label="Active paid plans" value={String(d.activePaidPlans)} />
        <Card label="Credits spent" value={String(d.creditsSpent)} note={`${d.creditsBought} bought`} />
        <Card label="AI cost" value={formatPrice(d.aiCost.total, d.aiCost.currency)} note={`${d.aiCost.calls} calls, ${d.aiCost.failed} failed`} />
        <Card label="Tenants and users" value={`${t?.n ?? 0} / ${u?.n ?? 0}`} />
      </dl>
      {d.truncated ? <p className="text-xs text-amber-700">Some numbers cover only the newest 20,000 rows.</p> : null}
    </div>
  );
}
