import { ThemeForm } from "@/components/theme-form";
import { requireMaster } from "@/core/auth/require-master";
import { getRequestTenant } from "@/core/auth/request-context";
import { getDb } from "@/core/db/client";
import { getThemeChoice } from "@/core/themes/service";

export default async function ThemesPage() {
  await requireMaster();
  const { tenant } = await getRequestTenant();
  const current = await getThemeChoice(getDb(), tenant.id);
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Themes</h1>
      <p className="max-w-xl text-sm text-neutral-600">Colours and corner style for the customer app and your public pages.</p>
      <ThemeForm current={current} />
    </div>
  );
}
