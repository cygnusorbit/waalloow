import { ThemeForm } from "@/components/theme-form";
import { requireStaff } from "@/core/auth/require-staff";
import { getRequestTenant } from "@/core/auth/request-context";
import { getDb } from "@/core/db/client";
import { getThemeChoice } from "@/core/themes/service";
import { PageHeader } from "@/components/ui/page-header";

export default async function ThemesPage() {
  await requireStaff("content");
  const { tenant } = await getRequestTenant();
  const current = await getThemeChoice(getDb(), tenant.id);
  return (
    <div className="space-y-4">
      <PageHeader title="Themes" description="Colours, side menu and corner style for the customer app and your public pages." />
      <ThemeForm current={current} />
    </div>
  );
}
