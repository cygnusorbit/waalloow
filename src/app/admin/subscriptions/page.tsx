import { desc, eq } from "drizzle-orm";
import { AssignPlanForm } from "@/components/assign-plan-form";
import { CancelSubscriptionButton } from "@/components/cancel-subscription-button";
import { requireStaffAs } from "@/core/auth/require-staff";
import { getRequestTenant } from "@/core/auth/request-context";
import { getDb } from "@/core/db/client";
import { plans, user, userSubscriptions } from "@/core/db/schema";
import { scoped } from "@/core/db/scoped";
import { formatPrice } from "@/core/plans/price";
import { formatDate, getLocale } from "@/core/settings/locale";

export default async function SubscriptionsPage() {
  const admin = await requireStaffAs(["support", "finance"]);
  const { tenant } = await getRequestTenant();
  const db = getDb();
  const locale = await getLocale(db, tenant.id);
  const allPlans = await db.select().from(plans);
  const subs = await scoped(db, { tenantId: tenant.id }).select(userSubscriptions).orderBy(desc(userSubscriptions.createdAt)).limit(50);
  const people = await Promise.all(subs.map(async (s) => (await db.select({ email: user.email }).from(user).where(eq(user.id, s.userId)).limit(1))[0]?.email ?? s.userId));
  const sellable = allPlans.filter((p) => p.status !== "retired");
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">Subscriptions</h1>
      <p className="max-w-xl text-sm text-neutral-600">Who is on which plan. Customers with no live subscription are on the free plan.</p>
      {admin.master ? <AssignPlanForm plans={sellable.map((p) => ({ id: p.id, name: p.name }))} /> : null}
      <table className="w-full max-w-4xl text-start text-sm">
        <thead><tr className="text-neutral-500"><th className="py-1">Customer</th><th>Plan</th><th>Status</th><th>Source</th><th>Paid until</th><th /></tr></thead>
        <tbody>
          {subs.length === 0 ? <tr><td colSpan={6} className="py-3 text-neutral-600">No subscriptions yet.</td></tr> : null}
          {subs.map((s, i) => {
            const plan = allPlans.find((p) => p.id === s.planId);
            return (
              <tr key={s.id} className="border-t border-neutral-200">
                <td className="py-2">{people[i]}</td>
                <td>{plan ? `${plan.name} · ${formatPrice(plan.priceAmount, plan.priceCurrency)}` : "Unknown"}</td>
                <td>{s.status === "past_due" ? `Past due${s.graceUntil ? `, plan runs to ${formatDate(s.graceUntil, locale)}` : ""}` : s.status}</td>
                <td>{s.source}</td>
                <td>{s.currentPeriodEnd ? formatDate(s.currentPeriodEnd, locale) : "No end"}</td>
                <td>{admin.master && (s.status === "active" || s.status === "past_due") ? <CancelSubscriptionButton id={s.id} label={people[i] ?? "this customer"} /> : null}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
