import { BulkGenerationForm } from "@/components/bulk-generation-form";
import { Card, CardBody } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { requireCustomer } from "@/core/auth/request-context";
import { getUserPlan, limitFor } from "@/core/subscriptions/service";
import { rowLimit } from "@/modules/backscreen/bulk-rules";
import { listEnabledBackdrops } from "@/modules/backscreen/library";

export default async function BulkGenerationPage() {
  const { session, tenant, db } = await requireCustomer();
  const max = rowLimit(limitFor(await getUserPlan(db, tenant.id, session.user.id), "bs.bulk_rows", 0));
  const backdrops = max > 0 ? (await listEnabledBackdrops(db, tenant.id)).map((b) => ({ id: b.id, name: b.name })) : [];
  return (
    <div className="max-w-3xl space-y-6">
      <PageHeader title="Bulk generation" description="Make a free watermarked backdrop for many brands at once from one of our pictures. Each one appears in My backdrops." />
      {max === 0 ? (
        <Card><CardBody><p className="text-[0.9375rem] text-ink">Your plan does not include bulk generation. See plans for more.</p></CardBody></Card>
      ) : backdrops.length === 0 ? (
        <Card><CardBody><p className="text-[0.9375rem] text-ink">There are no backdrops to pick from yet.</p></CardBody></Card>
      ) : (
        <BulkGenerationForm backdrops={backdrops} max={max} />
      )}
    </div>
  );
}
