import { UiLabelsForm } from "@/components/site-forms";
import { requireStaff } from "@/core/auth/require-staff";
import { getRequestTenant } from "@/core/auth/request-context";
import { getDb } from "@/core/db/client";
import { getUiLabels } from "@/core/site/ui-labels-store";

export default async function InterfaceLabelsPage() {
  await requireStaff("content");
  const { tenant } = await getRequestTenant();
  const labels = await getUiLabels(getDb(), tenant.id);
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Interface labels</h1>
      <p className="max-w-xl text-sm text-neutral-600">The words on the controls of the top bar, the side menu and the Customizer panel. Change a word here and it changes in the admin and in the customer app of this site. A blank box uses the default.</p>
      <UiLabelsForm values={labels} />
    </div>
  );
}
