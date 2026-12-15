import { NoticeForm } from "@/components/notice-form";
import { requireStaff } from "@/core/auth/require-staff";
import { getRequestTenant } from "@/core/auth/request-context";
import { getDb } from "@/core/db/client";
import { getNotice } from "@/core/notice/notice";

export default async function NoticePage() {
  await requireStaff("content");
  const { tenant } = await getRequestTenant();
  const n = await getNotice(getDb(), tenant.id);
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">In-app banners</h1>
      <p className="max-w-xl text-sm text-neutral-600">One message at the top of the customer app, shown to everyone. For a banner that targets some people, with several messages to compare, use Upgrade notifications.</p>
      <NoticeForm value={n} />
    </div>
  );
}
