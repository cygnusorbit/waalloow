import { notFound } from "next/navigation";
import { PageEditor } from "@/components/page-editor";
import { requireStaffAs } from "@/core/auth/require-staff";
import { getRequestTenant } from "@/core/auth/request-context";
import { getDb } from "@/core/db/client";
import { getPage } from "@/core/pages/service";
import { loadSiteData } from "@/core/pages/site-data";

export default async function EditPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { master } = await requireStaffAs("admin.pages");
  const { tenant } = await getRequestTenant();
  const page = await getPage(getDb(), tenant.id, id);
  if (!page) notFound();
  const site = await loadSiteData(getDb(), tenant, { withMailingLists: true });
  return <PageEditor id={page.id} slug={page.slug} initial={page.data as never} published={page.published} master={master} site={site} />;
}
