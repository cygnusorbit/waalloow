import Link from "next/link";
import { InviteForm, RevokeInvite } from "@/components/team-forms";
import { requireCustomer } from "@/core/auth/request-context";
import { formatDate, getLocale } from "@/core/settings/locale";
import { currentWorkspace } from "@/core/workspaces/current";
import { teamState } from "@/core/workspaces/gate";
import { canManageWorkspace, listInvites } from "@/core/workspaces/workspaces";
import { Card, CardBody } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { DataList } from "@/components/ui/data-list";
import { paramsOf } from "@/core/list-query";

export const metadata = { title: "Invites · WaallooW" };

export default async function InvitesPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { session, tenant, db } = await requireCustomer();
  const search = paramsOf(await searchParams);
  const { current } = await currentWorkspace(db, tenant.id, session.user.id);
  const team = await teamState(db, tenant.id, current);
  if (!team.on) {
    return (
      <div className="space-y-6">
        <PageHeader title="Invites" />
        <Card><CardBody><p className="text-[0.9375rem] text-ink">Inviting people is part of the Team plan. <Link href="/app/plan" className="text-primary underline">See plans</Link></p></CardBody></Card>
      </div>
    );
  }
  if (!canManageWorkspace(current.role)) {
    return (
      <div className="space-y-6">
        <PageHeader title="Invites" />
        <Card><CardBody><p className="text-[0.9375rem] text-ink">Only a workspace owner or admin can invite people.</p></CardBody></Card>
      </div>
    );
  }
  const locale = await getLocale(db, tenant.id);
  const pending = await listInvites(db, tenant.id, current.workspaceId);
  return (
    <div className="space-y-6">
      <PageHeader title="Invites" description="Each invite is for one email address and works for 7 days. The person must sign in with that address to accept." />
      <Card><CardBody><InviteForm /></CardBody></Card>
      <DataList
        base="/app/team/invites" search={search} title="Waiting for an answer" noun="invites" searchLabel="Search invites" filename="invites" empty="No invites waiting."
        rows={pending} rowKey={(i) => i.id} rowLabel={(i) => i.email} searchText={(i) => [i.email, i.role]}
        columns={[
          { head: "Email", cell: (i) => i.email },
          { head: "Role", cell: (i) => i.role },
          { head: "Expires", cell: (i) => formatDate(i.expiresAt, locale) },
          { head: "Actions", actions: true, cell: (i) => <RevokeInvite id={i.id} /> },
        ]}
      />
    </div>
  );
}
