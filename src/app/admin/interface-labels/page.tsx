import { UiLabelsForm } from "@/components/site-forms";
import { requireStaff } from "@/core/auth/require-staff";
import { getRequestTenant } from "@/core/auth/request-context";
import { getDb } from "@/core/db/client";
import { getUiLabels } from "@/core/site/ui-labels-store";
import { PageHeader } from "@/components/ui/page-header";

export default async function InterfaceLabelsPage() {
  await requireStaff("content");
  const { tenant } = await getRequestTenant();
  const labels = await getUiLabels(getDb(), tenant.id);
  return (
    <div className="space-y-4">
      <PageHeader title="Interface labels" description="The words on the controls of the top bar, the side menu and the Customizer panel. Change a word here and it changes in the admin and in the customer app of this site. A blank box uses the default." />
      <UiLabelsForm values={labels} />
    </div>
  );
}
