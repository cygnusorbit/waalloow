import { AppearanceDefaultsForm } from "@/components/site-forms";
import { ThemeForm } from "@/components/theme-form";
import { PageHeader } from "@/components/ui/page-header";
import { Tabs } from "@/components/ui/tabs";
import { requireStaffView } from "@/core/auth/require-staff";
import { getRequestTenant } from "@/core/auth/request-context";
import { getDb } from "@/core/db/client";
import { resolvePrefs } from "@/core/shell/prefs";
import { getAppearanceDefaults } from "@/core/shell/prefs-store";
import { getUiLabels } from "@/core/site/ui-labels-store";
import { getThemeChoice } from "@/core/themes/service";

const TABS = [
  { key: "themes", label: "Themes" },
  { key: "defaults", label: "Appearance defaults" },
];

export default async function ThemesPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  await requireStaffView("admin.themes");
  const { tab: asked } = await searchParams;
  const tab = TABS.find((t) => t.key === asked)?.key ?? "themes";
  const { tenant } = await getRequestTenant();
  const db = getDb();
  return (
    <div className="space-y-4">
      <PageHeader title="Themes" description="One look for the admin and the customer app: colours, side menu and corner style." />
      <Tabs label="Theme sections" items={TABS.map((t) => ({ label: t.label, href: `/admin/themes?tab=${t.key}`, active: t.key === tab }))} />
      {tab === "themes" ? <ThemeForm current={await getThemeChoice(db, tenant.id)} /> : null}
      {tab === "defaults" ? (
        <>
          <p className="max-w-xl text-[0.9375rem] text-muted">
            How the admin and the customer app look for everyone who has not chosen for themselves. Each person can change their own look with the settings button at the edge of the page; what they choose stays on their device and wins over these defaults.
          </p>
          <AppearanceDefaultsForm values={resolvePrefs(await getAppearanceDefaults(db, tenant.id), {})} labels={await getUiLabels(db, tenant.id)} />
        </>
      ) : null}
    </div>
  );
}
