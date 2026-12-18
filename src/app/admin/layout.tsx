import Link from "next/link";
import { Suspense, type CSSProperties, type ReactNode } from "react";
import { AccountMenu } from "@/components/shell/account-menu";
import { menuRowClass } from "@/components/shell/menu-styles";
import { Shell } from "@/components/shell/shell";
import { SignOutButton } from "@/components/sign-out-button";
import { requireAdminUser } from "@/core/auth/require-staff";
import { canOpenItem } from "@/core/staff/permissions";
import { loadGrid } from "@/core/staff/permission-store";
import { getDb } from "@/core/db/client";
import { menuOrder } from "@/core/db/schema";
import { buildMenu } from "@/core/menu/build";
import { platformManifest } from "@/core/modules/core";
import { getPlatformTenantId } from "@/core/tenancy/platform";
import { getSavedThemeChoice } from "@/core/themes/service";
import { getTheme, readableOn, themeVars } from "@/core/themes/themes";
import { DEFAULT_UI_LABELS } from "@/core/site/ui-labels";
import { getUiLabels } from "@/core/site/ui-labels-store";
import { cookies } from "next/headers";
import { COOKIE_NAME, prefsFromCookie, resolvePrefs } from "@/core/shell/prefs";
import { getAppearanceDefaults } from "@/core/shell/prefs-store";
import { scoped } from "@/core/db/scoped";
import { modules } from "@/registry";
import pkg from "../../../package.json";

async function AdminFrame({ children }: { children: ReactNode }) {
  const { session, master, role } = await requireAdminUser();
  const db = getDb();
  const tenantId = await getPlatformTenantId(db);
  const order = tenantId ? await scoped(db, { tenantId }).select(menuOrder) : [];
  const full = buildMenu({ manifests: [platformManifest, ...modules], surface: "admin", entitlements: new Map(), order });
  // Staff see only the items their role may open; the Master sees everything.
  const grid = tenantId ? await loadGrid(db, tenantId) : new Map();
  const showDashboard = master || canOpenItem(grid, role, "admin.dashboard");
  // The Dashboard link sits on top, outside the groups, so it is left out of Overview (it was shown twice).
  const visible = showDashboard ? full.map((g) => ({ ...g, items: g.items.filter((i) => i.key !== "admin.dashboard") })) : full;
  const menu = master ? visible : visible.map((g) => ({ ...g, items: g.items.filter((i) => canOpenItem(grid, role, i.key)) }));
  const menuGroups = menu.filter((g) => g.items.length > 0);
  const labels = tenantId ? await getUiLabels(db, tenantId) : DEFAULT_UI_LABELS;
  const defaults = resolvePrefs(tenantId ? await getAppearanceDefaults(db, tenantId) : {}, {});
  const own = prefsFromCookie((await cookies()).get(COOKIE_NAME)?.value);
  // The theme chosen on Themes dresses the admin too; until one is chosen the admin keeps its built-in look.
  const theme = tenantId ? await getSavedThemeChoice(db, tenantId) : null;

  return (
    <Shell
      variant="admin"
      labels={labels}
      defaults={defaults}
      own={own}
      semiDarkDefault={theme ? readableOn(getTheme(theme.key).sidebar) === "#ffffff" : true}
      style={theme ? (themeVars(theme) as CSSProperties) : undefined}
      brand={{ name: "WaallooW", href: "/admin" }}
      home={showDashboard ? { label: "Dashboard", href: "/admin" } : undefined}
      groups={menuGroups.map((g) => ({ group: g.group, items: g.items.map((i) => ({ key: i.key, label: i.label, href: i.href })) }))}
      topbar={
        <AccountMenu email={session.user.email} label={labels.account}>
          <Link href="/app" className={menuRowClass}>Home</Link>
          <Link href="/app/account" className={menuRowClass}>Account settings</Link>
          <SignOutButton className={menuRowClass} />
        </AccountMenu>
      }
      footerNote={`v${pkg.version}`}
    >
      {children}
    </Shell>
  );
}

export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<p className="p-6 text-sm text-neutral-500">Loading…</p>}>
      <AdminFrame>{children}</AdminFrame>
    </Suspense>
  );
}
