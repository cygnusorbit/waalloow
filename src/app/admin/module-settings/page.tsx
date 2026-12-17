import Link from "next/link";
import type { ReactNode } from "react";
import { AiPanel } from "@/components/admin-panels/ai-panel";
import { CreditCostsPanel } from "@/components/admin-panels/credit-costs-panel";
import { FlagsPanel } from "@/components/admin-panels/flags-panel";
import { GhlOverridePanel } from "@/components/admin-panels/ghl-override-panel";
import { ModerationPanel } from "@/components/admin-panels/moderation-panel";
import { StoragePanel } from "@/components/admin-panels/storage-panel";
import { ButtonLink } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { Tabs } from "@/components/ui/tabs";
import { requireMaster } from "@/core/auth/require-master";
import { modules } from "@/registry";

const address = (tab: string, child?: number) => `/admin/module-settings?tab=${tab}${child === undefined ? "" : `&child=${child}`}`;

/** The form behind each settings link, shown inside this page. A link with no entry here falls back to an "Open" button. */
const PANELS: Record<string, () => ReactNode> = {
  "/admin/platform-settings": () => <StoragePanel />,
  "/admin/credits": () => <CreditCostsPanel />,
  "/admin/ai-providers": () => <AiPanel />,
  "/admin/feature-flags": () => <FlagsPanel />,
  "/admin/ghl": () => <GhlOverridePanel />,
  "/admin/moderation": () => <ModerationPanel />,
};

export default async function ModuleSettingsPage({ searchParams }: { searchParams: Promise<{ tab?: string; child?: string }> }) {
  await requireMaster();
  const { tab: requestedTab, child: requestedChild } = await searchParams;
  const withSettings = modules.filter((m) => m.settingsTab);
  const current = withSettings.find((m) => m.key === requestedTab) ?? withSettings[0];
  const links = current?.settingsLinks ?? [];
  const index = Math.min(Math.max(Number.parseInt(requestedChild ?? "0", 10) || 0, 0), Math.max(links.length - 1, 0));
  const selected = links[index];
  const panel = selected ? PANELS[selected.href] : undefined;
  return (
    <div className="space-y-6">
      <PageHeader title="Module settings" description="The settings of each module, one tab per module and one section per setting. Turning a module on or off is on the Module registry page." />
      {current ? (
        <>
          <Tabs label="Module settings sections" items={withSettings.map((m) => ({ label: m.name, href: address(m.key), active: m.key === current.key }))} />
          {selected ? (
            <div className="grid items-start gap-6 md:grid-cols-[16rem_1fr]">
              <nav aria-label={`${current.name} settings`} className="flex flex-col gap-1 rounded-md bg-card p-3 shadow-card">
                {links.map((l, i) => (
                  <Link key={l.href + l.label} href={address(current.key, i)} aria-current={i === index ? "page" : undefined} className={`rounded-md px-3 py-2 text-[0.9375rem] transition-colors motion-reduce:transition-none ${i === index ? "bg-primary/10 font-medium text-primary" : "text-muted hover:bg-primary/5 hover:text-primary"}`}>{l.label}</Link>
                ))}
              </nav>
              <div className="space-y-4">
                {panel ? panel() : (
                  <Card>
                    <CardHeader title={selected.label} subtitle={selected.note} />
                    <CardBody className="pt-0">
                      <ButtonLink href={selected.href} variant="primary">Open {selected.label}</ButtonLink>
                    </CardBody>
                  </Card>
                )}
                {panel ? <p className="text-[0.8125rem] text-muted">Also on its own page: <Link href={selected.href} className="text-primary hover:underline">{selected.label}</Link></p> : null}
              </div>
            </div>
          ) : (
            <Card>
              <CardBody className="text-sm text-muted">No settings yet.</CardBody>
            </Card>
          )}
        </>
      ) : (
        <Card>
          <CardBody className="text-sm text-muted">No module has settings yet.</CardBody>
        </Card>
      )}
    </div>
  );
}
