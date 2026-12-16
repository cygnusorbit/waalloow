import Link from "next/link";
import { requireMaster } from "@/core/auth/require-master";
import { getDb } from "@/core/db/client";
import { formatDate, getLocale } from "@/core/settings/locale";
import { getRequestTenant } from "@/core/auth/request-context";
import { listTenants } from "@/core/tenants/tenants";
import { PageHeader } from "@/components/ui/page-header";
import { TableCard } from "@/components/ui/table-card";
import { StatCard } from "@/components/ui/stat-card";
import { StatusBadge } from "@/components/ui/status-badge";
import { buttonStyles } from "@/components/ui/button";

const smallButton = buttonStyles("secondary", "sm");

const TYPE: Record<string, string> = { platform: "Platform", direct: "Direct", enterprise: "Enterprise", white_label: "White Label" };

export default async function TenantsPage() {
  await requireMaster();
  const { tenant } = await getRequestTenant();
  const db = getDb();
  const [list, locale] = await Promise.all([listTenants(db), getLocale(db, tenant.id)]);
  const day = (d: Date | null | undefined) => (d ? formatDate(d, locale) : "");
  return (
    <div className="space-y-6">
      <PageHeader title="Tenants" actions={<Link href="/admin/tenants/new" className={buttonStyles("primary", "md")}>Create tenant</Link>} />
      <dl className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard icon="building" tone="primary" label="Tenants" value={String(list.length)} />
        <StatCard icon="check" tone="success" label="Active" value={String(list.filter((t) => t.status === "active").length)} />
      </dl>
      <TableCard title="All tenants">
      <table className="w-full text-start text-sm">
        <thead><tr><th>Name</th><th>Type</th><th>State</th><th>Domains</th><th>Renews</th><th /></tr></thead>
        <tbody>
          {list.map((t) => (
            <tr key={t.id} className="border-b border-neutral-100">
              <td>{t.name}</td><td>{TYPE[t.type] ?? t.type}</td><td><StatusBadge status={t.status} /></td>
              <td>{t.domains.join(", ")}</td><td>{day(t.contract?.renewsAt)}</td>
              <td>{t.type === "platform" ? null : <Link href={`/admin/tenants/${t.id}`} className={smallButton}>Open</Link>}</td>
            </tr>
          ))}
        </tbody>
      </table>
      </TableCard>
    </div>
  );
}
