import { notFound } from "next/navigation";
import { PageEditor } from "@/components/page-editor";
import { requireStaff } from "@/core/auth/require-staff";
import { getRequestTenant } from "@/core/auth/request-context";
import { getDb } from "@/core/db/client";
import { getPage } from "@/core/pages/service";

export default async function EditPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await requireStaff("content");
  const { tenant } = await getRequestTenant();
  const page = await getPage(getDb(), tenant.id, id);
  if (!page) notFound();
  return <PageEditor id={page.id} initial={page.data as never} published={page.published} />;
}
