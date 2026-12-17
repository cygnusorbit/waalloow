import { requireMaster } from "@/core/auth/require-master";
import { getRequestTenant } from "@/core/auth/request-context";
import { getDb } from "@/core/db/client";
import { listActivity } from "@/core/insights/insights";
import { formatDate, getLocale } from "@/core/settings/locale";
import { Badge } from "@/components/ui/badge";
import { DataList } from "@/components/ui/data-list";
import { paramsOf } from "@/core/list-query";
import { PageHeader } from "@/components/ui/page-header";

export default async function LiveActivityPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireMaster();
  const { tenant } = await getRequestTenant();
  const db = getDb();
  const search = paramsOf(await searchParams);
  const [items, locale] = await Promise.all([listActivity(db, tenant.id, 50), getLocale(db, tenant.id)]);
  return (
    <div className="space-y-6">
      <PageHeader title="Live activity" description="The newest 50 events: orders and every change made in /admin. Reload the page to refresh it." />
      <DataList
        base="/admin/live-activity" search={search} title="Latest events" noun="events" searchLabel="Search events" filename="live-activity" empty="Nothing has happened yet."
        rows={items.map((a, i) => ({ ...a, i }))} rowKey={(a) => String(a.i)} rowLabel={(a) => a.text} searchText={(a) => [a.text, a.kind === "order" ? "Order" : "Change"]}
        columns={[
          { head: "When", className: "whitespace-nowrap text-muted", cell: (a) => formatDate(a.at, locale, true) },
          { head: "Type", cell: (a) => <Badge tone={a.kind === "order" ? "info" : "neutral"}>{a.kind === "order" ? "Order" : "Change"}</Badge> },
          { head: "Event", cell: (a) => a.text },
        ]}
      />
    </div>
  );
}
