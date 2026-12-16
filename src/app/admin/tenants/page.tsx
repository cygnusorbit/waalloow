import Link from "next/link";
import { requireMaster } from "@/core/auth/require-master";
import { getDb } from "@/core/db/client";
import { formatDate, getLocale } from "@/core/settings/locale";
import { getRequestTenant } from "@/core/auth/request-context";
import { listTenants } from "@/core/tenants/tenants";

const TYPE: Record<string, string> = { platform: "Platform", direct: "Direct", enterprise: "Enterprise", white_label: "White Label" };

export default async function TenantsPage() {
  await requireMaster();
  const { tenant } = await getRequestTenant();
  const db = getDb();
  const [list, locale] = await Promise.all([listTenants(db), getLocale(db, tenant.id)]);
  const day = (d: Date | null | undefined) => (d ? formatDate(d, locale) : "");
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Tenants</h1>
        <Link href="/admin/tenants/new" className="rounded border border-neutral-300 px-3 py-1 text-sm hover:bg-neutral-100">Create tenant</Link>
      </div>
      <table className="w-full max-w-5xl text-start text-sm">
        <thead><tr className="border-b border-neutral-200 text-neutral-500"><th className="py-2 pe-4 font-medium">Name</th><th className="py-2 pe-4 font-medium">Type</th><th className="py-2 pe-4 font-medium">State</th><th className="py-2 pe-4 font-medium">Domains</th><th className="py-2 pe-4 font-medium">Renews</th><th className="py-2 font-medium" /></tr></thead>
        <tbody>
          {list.map((t) => (
            <tr key={t.id} className="border-b border-neutral-100">
              <td className="py-2 pe-4">{t.name}</td><td className="py-2 pe-4">{TYPE[t.type] ?? t.type}</td><td className="py-2 pe-4">{t.status}</td>
              <td className="py-2 pe-4">{t.domains.join(", ")}</td><td className="py-2 pe-4">{day(t.contract?.renewsAt)}</td>
              <td className="py-2">{t.type === "platform" ? null : <Link href={`/admin/tenants/${t.id}`} className="underline">Open</Link>}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
