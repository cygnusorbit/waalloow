import { NoticeForm } from "@/components/notice-form";
import { requireStaffView } from "@/core/auth/require-staff";
import { getRequestTenant } from "@/core/auth/request-context";
import { getDb } from "@/core/db/client";
import { getNotice } from "@/core/notice/notice";
import { PageHeader } from "@/components/ui/page-header";

export default async function NoticePage() {
  await requireStaffView("admin.notice");
  const { tenant } = await getRequestTenant();
  const n = await getNotice(getDb(), tenant.id);
  return (
    <div className="space-y-4">
      <PageHeader title="In-app banners" description="One message at the top of the customer app, shown to everyone. For a banner that targets some people, with several messages to compare, use A/B notifications." />
      <NoticeForm value={n} />
    </div>
  );
}
