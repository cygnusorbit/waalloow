import Link from "next/link";
import { BrandKitForm } from "@/components/team-forms";
import { requireCustomer } from "@/core/auth/request-context";
import { STYLE_LABELS } from "@/modules/backscreen/styles";
import { currentWorkspace } from "@/core/workspaces/current";
import { getBrandKit } from "@/core/workspaces/brandkit";
import { teamState } from "@/core/workspaces/gate";
import { canManageWorkspace } from "@/core/workspaces/workspaces";
import { PageHeader } from "@/components/ui/page-header";

export const metadata = { title: "Brand kit · WaallooW" };

export default async function BrandKitPage() {
  const { session, tenant, db } = await requireCustomer();
  const { current } = await currentWorkspace(db, tenant.id, session.user.id);
  const team = await teamState(db, tenant.id, current);
  if (!team.on) {
    return (
      <div className="max-w-xl space-y-3">
        <PageHeader title="Brand kit" />
        <p className="text-sm text-neutral-700">A shared brand kit is part of the Team plan. <Link href="/app/plan" className="underline">See plans</Link></p>
      </div>
    );
  }
  const kit = await getBrandKit(db, tenant.id, current.workspaceId);
  return (
    <div className="space-y-6">
      <PageHeader title="Brand kit" description={<>{current.name}. Everyone in this workspace starts new backdrops from these choices.</>} />
      <BrandKitForm kit={kit} styles={STYLE_LABELS} canEdit={canManageWorkspace(current.role)} />
    </div>
  );
}
