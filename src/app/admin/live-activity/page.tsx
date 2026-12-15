import { requireMaster } from "@/core/auth/require-master";
import { getRequestTenant } from "@/core/auth/request-context";
import { getDb } from "@/core/db/client";
import { listActivity } from "@/core/insights/insights";
import { formatDate, getLocale } from "@/core/settings/locale";

export default async function LiveActivityPage() {
  await requireMaster();
  const { tenant } = await getRequestTenant();
  const db = getDb();
  const [items, locale] = await Promise.all([listActivity(db, tenant.id, 50), getLocale(db, tenant.id)]);
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Live activity</h1>
      <p className="max-w-xl text-sm text-neutral-600">The newest 50 events: orders and every change made in /admin. Reload the page to refresh it.</p>
      {items.length === 0 ? <p className="text-sm text-neutral-600">Nothing has happened yet.</p> : (
        <ul className="max-w-3xl divide-y divide-neutral-100 text-sm">
          {items.map((a, i) => <li key={i} className="flex gap-4 py-2"><time className="w-40 shrink-0 text-neutral-500">{formatDate(a.at, locale, true)}</time><span>{a.text}</span></li>)}
        </ul>
      )}
    </div>
  );
}
