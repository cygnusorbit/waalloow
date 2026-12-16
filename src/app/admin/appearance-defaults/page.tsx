import { AppearanceDefaultsForm } from "@/components/site-forms";
import { requireStaff } from "@/core/auth/require-staff";
import { getRequestTenant } from "@/core/auth/request-context";
import { getDb } from "@/core/db/client";
import { resolvePrefs } from "@/core/shell/prefs";
import { getAppearanceDefaults } from "@/core/shell/prefs-store";
import { getUiLabels } from "@/core/site/ui-labels-store";
import { PageHeader } from "@/components/ui/page-header";

export default async function AppearanceDefaultsPage() {
  await requireStaff("content");
  const { tenant } = await getRequestTenant();
  const db = getDb();
  const [saved, labels] = await Promise.all([getAppearanceDefaults(db, tenant.id), getUiLabels(db, tenant.id)]);
  return (
    <div className="space-y-4">
      <PageHeader title="Appearance defaults" />
      <p className="max-w-xl text-[0.9375rem] text-muted">
        How the admin and the customer app look for everyone who has not chosen for themselves. Each person can change their own look with the settings button at the edge of the page; what they choose stays on their device and wins over these defaults.
      </p>
      <AppearanceDefaultsForm values={resolvePrefs(saved, {})} labels={labels} />
    </div>
  );
}
