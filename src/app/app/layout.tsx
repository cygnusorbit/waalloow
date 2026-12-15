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
import { themeVars } from "@/core/themes/themes";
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
  const themeStyle = themeVars(await getThemeChoice(db, tenant.id)) as React.CSSProperties;
  const credits = await getBalance(db, tenant.id, session.user.id);
  const preview = master || Boolean((session.session as { impersonatedBy?: string | null }).impersonatedBy);
  const shown = await pickNotification(db, tenant.id, { record: !preview, userId: session.user.id, isPaid: Boolean((await getUserPlan(db, tenant.id, session.user.id)).subscription), credits, accountCreatedAt: session.user.createdAt });
  const viewingAs = (session.session as { impersonatedBy?: string | null }).impersonatedBy ? session.user.email : null;

  return (
    <div className="flex min-h-screen bg-(--page-bg)" style={themeStyle}>
      <aside className="w-60 shrink-0 border-r border-neutral-200 bg-(--surface) p-4">
        <Link href="/app" className="mb-6 block text-lg font-semibold">{tenant.name}</Link>
        <nav aria-label="Main" className="space-y-5">
          {menu.map((g) => (
            <div key={g.group}>
              <p className="mb-1 text-xs font-medium uppercase tracking-wide text-neutral-500">{g.group}</p>
              <ul className="space-y-1">
                {g.items.map((i) => (
                  <li key={i.key}>
                    <Link href={i.href} className="block rounded px-2 py-1 text-sm text-neutral-800 hover:bg-neutral-200">{i.label}</Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
          {team.on ? (
            <div>
              <p className="mb-1 text-xs font-medium uppercase tracking-wide text-neutral-500">Team</p>
              <ul className="space-y-1">
                <li><Link href="/app/team/members" className="block rounded px-2 py-1 text-sm text-neutral-800 hover:bg-neutral-200">Members and roles</Link></li>
                <li><Link href="/app/team/invites" className="block rounded px-2 py-1 text-sm text-neutral-800 hover:bg-neutral-200">Invites</Link></li>
                <li><Link href="/app/brand-kit" className="block rounded px-2 py-1 text-sm text-neutral-800 hover:bg-neutral-200">Brand kit</Link></li>
              </ul>
            </div>
          ) : null}
        </nav>
        {workspaces.length > 1 ? (
          <form action={switchWorkspaceAction} className="mt-6 space-y-1">
            <label className="block text-xs font-medium uppercase tracking-wide text-neutral-500" htmlFor="workspaceId">Workspace</label>
            <select id="workspaceId" name="workspaceId" defaultValue={workspace.workspaceId} className="w-full rounded border border-neutral-300 px-2 py-1 text-sm">
              {workspaces.map((w) => <option key={w.workspaceId} value={w.workspaceId}>{w.name}</option>)}
            </select>
            <button type="submit" className="text-xs underline">Switch</button>
          </form>
        ) : null}
      </aside>
      <div className="flex-1">
        <header className="flex items-center justify-end gap-4 border-b border-neutral-200 px-6 py-3 text-sm">
          <Link href="/app/plan" className="underline">My plan</Link>
          <Link href="/app/invoices" className="underline">Invoices</Link>
          <Link href="/app/account" className="underline">Account settings</Link>
          <Link href="/app/credits" className="text-neutral-600 underline">{credits} credits</Link>
          {master ? <Link href="/admin" className="underline">Admin</Link> : null}
          <span className="text-neutral-600">{session.user.email}</span>
          <SignOutButton />
        </header>
        {viewingAs ? (
          <div role="alert" className="flex items-center gap-4 border-b border-red-300 bg-red-50 px-6 py-2 text-sm text-red-900">
            <span>You are viewing as {viewingAs}. Account changes are turned off.</span>
            <form action={stopViewingAction}><button type="submit" className="font-medium underline">Stop viewing</button></form>
          </div>
        ) : null}
        {notice.enabled && notice.text ? (
          <div role="note" className="border-b border-amber-300 bg-amber-50 px-6 py-2 text-sm text-amber-900">
            {notice.text}{" "}
            {notice.href && notice.linkLabel ? <a href={notice.href} className="font-medium underline">{notice.linkLabel}</a> : null}
          </div>
        ) : null}
        {shown ? (
          <div role="note" aria-label="Offer" className="flex items-center gap-3 border-b border-sky-300 bg-sky-50 px-6 py-2 text-sm text-sky-900">
            <span>{shown.text}</span>
            {shown.href && shown.ctaLabel ? <a href={`/api/notification/click?r=${shown.ruleId}&v=${shown.variantKey}`} className="font-medium underline">{shown.ctaLabel}</a> : null}
            <form action={dismissNotificationAction.bind(null, shown.ruleId, shown.variantKey)} className="ml-auto"><button type="submit" className="text-xs underline">Close</button></form>
          </div>
        ) : null}
        {maintenance ? (
          <div role="alert" className="border-b border-red-300 bg-red-50 px-6 py-2 text-sm text-red-900">
            {master ? `Maintenance is on. Customers see: ${maintenance}` : maintenance}
          </div>
        ) : null}
        <div className="p-6">{maintenance && !master ? <p className="text-sm text-neutral-700">The site is paused for maintenance. Please check back soon.</p> : children}</div>
      </div>
    </div>
  );
}

export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<p className="p-6 text-sm text-neutral-500">Loading…</p>}>
      <AppFrame>{children}</AppFrame>
    </Suspense>
  );
}
