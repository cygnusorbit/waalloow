import { NoticeForm } from "@/components/notice-form";
import { requireMaster } from "@/core/auth/require-master";
import { getRequestTenant } from "@/core/auth/request-context";
import { getDb } from "@/core/db/client";
import { getNotice } from "@/core/notice/notice";

export default async function NoticePage() {
  await requireMaster();
  const { tenant } = await getRequestTenant();
  const n = await getNotice(getDb(), tenant.id);
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Customer banner</h1>
      <p className="max-w-xl text-sm text-neutral-600">One message at the top of the customer app, for example an upgrade offer.</p>
      <NoticeForm value={n} />
    </div>
  );
}
