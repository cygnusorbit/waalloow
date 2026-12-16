import Link from "next/link";
import { CreatePageForm } from "@/components/create-page-form";
import { requireStaff } from "@/core/auth/require-staff";
import { getRequestTenant } from "@/core/auth/request-context";
import { getDb } from "@/core/db/client";
import { listPages } from "@/core/pages/service";
import { PageHeader } from "@/components/ui/page-header";

export default async function PagesAdmin() {
  await requireStaff("content");
  const { tenant } = await getRequestTenant();
  const pages = await listPages(getDb(), tenant.id);
  return (
    <div className="space-y-6">
      <PageHeader title="Pages" />
      <CreatePageForm />
      <ul className="max-w-xl divide-y divide-neutral-200 rounded-lg border border-neutral-200">
        {pages.length === 0 ? <li className="p-3 text-sm text-neutral-600">No pages yet.</li> : null}
        {pages.map((p) => (
          <li key={p.id} className="flex items-center justify-between p-3 text-sm">
            <Link href={`/admin/pages/${p.id}`} className="font-medium underline">{p.title}</Link>
            <span className="text-neutral-500">/p/{p.slug} · {p.published ? "Live" : "Draft"}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
