import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { SignOutButton } from "@/components/sign-out-button";
import { stopViewingAction } from "@/core/customers/actions";
import { isMaster } from "@/core/auth/master";
import { requireCustomer } from "@/core/auth/request-context";
import { menuOrder } from "@/core/db/schema";
import { scoped } from "@/core/db/scoped";
import { loadEntitlements } from "@/core/entitlements/load";
import { buildMenu } from "@/core/menu/build";
import { getBalance } from "@/core/payments/ledger";
import { getThemeChoice } from "@/core/themes/service";
import { getTheme, readableOn, themeVars } from "@/core/themes/themes";
import { getNotice } from "@/core/notice/notice";
import { pickNotification } from "@/core/engage/notifications";
import { dismissNotificationAction } from "@/core/engage/stage5-actions";
import { getUserPlan } from "@/core/subscriptions/service";
import { maintenanceNotice } from "@/core/ops/ops";
import { parseSecretsKey } from "@/core/crypto/secrets";
import { currentWorkspace } from "@/core/workspaces/current";
import { teamState } from "@/core/workspaces/gate";
import { switchWorkspaceAction } from "@/core/workspaces/actions";
import { modules } from "@/registry";
import { getUiLabels } from "@/core/site/ui-labels-store";
import { cookies } from "next/headers";
import { COOKIE_NAME, prefsFromCookie, resolvePrefs } from "@/core/shell/prefs";
import { getAppearanceDefaults } from "@/core/shell/prefs-store";
import { AccountMenu } from "@/components/shell/account-menu";
import { menuRowClass } from "@/components/shell/menu-styles";
import { Shell } from "@/components/shell/shell";
import { Banner } from "@/components/ui/banner";

async function AppFrame({ children }: { children: ReactNode }) {
  const { session, tenant, db } = await requireCustomer();
  const entitlements = await loadEntitlements(db, tenant.id, modules.map((m) => m.key));
  const order = await scoped(db, { tenantId: tenant.id }).select(menuOrder);
  const menu = buildMenu({ manifests: modules, surface: "app", entitlements, order });
  const master = await isMaster(db, session.user.id);
  const { list: workspaces, current: workspace } = await currentWorkspace(db, tenant.id, session.user.id);
  const team = await teamState(db, tenant.id, workspace);
  const notice = await getNotice(db, tenant.id);
  const maintenance = await maintenanceNotice(db, tenant.id, parseSecretsKey(process.env.SECRETS_KEY));
  const themeChoice = await getThemeChoice(db, tenant.id);
  const themeStyle = themeVars(themeChoice) as React.CSSProperties;
  const semiDarkDefault = readableOn(getTheme(themeChoice.key).sidebar) === "#ffffff";
  const labels = await getUiLabels(db, tenant.id);
  const defaults = resolvePrefs(await getAppearanceDefaults(db, tenant.id), {});
  const own = prefsFromCookie((await cookies()).get(COOKIE_NAME)?.value);
  const credits = await getBalance(db, tenant.id, session.user.id);
  const preview = master || Boolean((session.session as { impersonatedBy?: string | null }).impersonatedBy);
  const shown = await pickNotification(db, tenant.id, { record: !preview, userId: session.user.id, isPaid: Boolean((await getUserPlan(db, tenant.id, session.user.id)).subscription), credits, accountCreatedAt: session.user.createdAt });
  const viewingAs = (session.session as { impersonatedBy?: string | null }).impersonatedBy ? session.user.email : null;

  const groups = [
    ...menu.map((g) => ({ group: g.group, items: g.items.map((i) => ({ key: i.key, label: i.label, href: i.href })) })),
    ...(team.on
      ? [
          { group: "Brand kit", items: [{ key: "brand-kit", label: "Logos and colors", href: "/app/brand-kit" }] },
          {
            group: "Team",
            items: [
              { key: "team-members", label: "Members and roles", href: "/app/team/members" },
              { key: "team-invites", label: "Invites", href: "/app/team/invites" },
              { key: "team-library", label: "Shared library", href: "/app/team/library" },
              { key: "team-workspaces", label: "Workspaces", href: "/app/team/workspaces" },
            ],
          },
        ]
      : []),
    {
      group: "Billing",
      items: [
        { key: "billing-plan", label: "Plan and upgrade", href: "/app/plan" },
        { key: "billing-invoices", label: "Invoices", href: "/app/invoices" },
        { key: "billing-payment-method", label: "Payment method", href: "/app/payment-method" },
        { key: "billing-credits", label: "Credits and add-ons", href: "/app/credits" },
      ],
    },
    { group: "Account settings", items: [{ key: "account-profile", label: "Profile", href: "/app/account" }] },
  ];
  const hasBanners = Boolean(viewingAs || (notice.enabled && notice.text) || shown || maintenance);

  return (
    <Shell
      variant="app"
      labels={labels}
      defaults={defaults}
      own={own}
      semiDarkDefault={semiDarkDefault}
      brand={{ name: tenant.name, href: "/app" }}
      home={{ label: "Home", href: "/app" }}
      groups={groups}
      style={themeStyle}
      topbar={
        <>
          <Link href="/app/credits" className="rounded-md px-3 py-1.5 text-sm font-medium text-primary hover:bg-primary/10">
            {credits} credits
          </Link>
          <AccountMenu email={session.user.email} label={labels.account}>
            <Link href="/app/plan" className={menuRowClass}>My plan</Link>
            <Link href="/app/invoices" className={menuRowClass}>Invoices</Link>
            <Link href="/app/account" className={menuRowClass}>Account settings</Link>
            {master ? <Link href="/admin" className={menuRowClass}>Admin</Link> : null}
            <SignOutButton className={menuRowClass} />
          </AccountMenu>
        </>
      }
      sidebarFooter={
        workspaces.length > 1 ? (
          <form action={switchWorkspaceAction} className="space-y-2">
            <label className="block text-xs font-medium uppercase tracking-wide text-sidebar-muted" htmlFor="workspaceId">Workspace</label>
            <select id="workspaceId" name="workspaceId" defaultValue={workspace.workspaceId} className="w-full rounded-md border border-sidebar-line bg-sidebar-hover px-2 py-1.5 text-sm text-sidebar-strong [&>option]:text-ink">
              {workspaces.map((w) => <option key={w.workspaceId} value={w.workspaceId}>{w.name}</option>)}
            </select>
            <button type="submit" className="text-xs text-sidebar-ink underline">Switch</button>
          </form>
        ) : null
      }
      banners={
        hasBanners ? (
          <>
            {viewingAs ? (
              <Banner tone="danger" role="alert">
                <span>You are viewing as {viewingAs}. Account changes are turned off.</span>
                <form action={stopViewingAction} className="ms-auto"><button type="submit" className="font-medium underline">Stop viewing</button></form>
              </Banner>
            ) : null}
            {notice.enabled && notice.text ? (
              <Banner tone="warning" role="note">
                <span>
                  {notice.text}{" "}
                  {notice.href && notice.linkLabel ? <a href={notice.href} className="font-medium underline">{notice.linkLabel}</a> : null}
                </span>
              </Banner>
            ) : null}
            {shown ? (
              <Banner tone="info" role="note" aria-label="Offer">
                <span>{shown.text}</span>
                {shown.href && shown.ctaLabel ? <a href={`/api/notification/click?r=${shown.ruleId}&v=${shown.variantKey}`} className="font-medium underline">{shown.ctaLabel}</a> : null}
                <form action={dismissNotificationAction.bind(null, shown.ruleId, shown.variantKey)} className="ms-auto"><button type="submit" className="text-xs underline">Close</button></form>
              </Banner>
            ) : null}
            {maintenance ? (
              <Banner tone="danger" role="alert">
                {master ? `Maintenance is on. Customers see: ${maintenance}` : maintenance}
              </Banner>
            ) : null}
          </>
        ) : null
      }
    >
      {maintenance && !master ? <p className="text-sm text-muted">The site is paused for maintenance. Please check back soon.</p> : children}
    </Shell>
  );
}

export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<p className="p-6 text-sm text-neutral-500">Loading…</p>}>
      <AppFrame>{children}</AppFrame>
    </Suspense>
  );
}
