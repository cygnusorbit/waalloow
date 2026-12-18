import { UiLabelsForm } from "@/components/site-forms";
import { requireStaffView } from "@/core/auth/require-staff";
import { getRequestTenant } from "@/core/auth/request-context";
import { getDb } from "@/core/db/client";
import { getUiLabels } from "@/core/site/ui-labels-store";
import { PageHeader } from "@/components/ui/page-header";

export default async function InterfaceLabelsPage() {
  await requireStaffView("admin.interface-labels");
  const { tenant } = await getRequestTenant();
  const labels = await getUiLabels(getDb(), tenant.id);
  return (
    <div className="space-y-6">
      <PageHeader title="Menu & Labels" description="The words on the top bar, the side menu and the Customizer panel. Change a word and it changes in the admin and in the customer app of this site. Leave a box empty to use the default." />
      <UiLabelsForm values={labels} />
    </div>
  );
}
