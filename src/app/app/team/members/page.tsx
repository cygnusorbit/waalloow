import Link from "next/link";
import { RemoveMember, RoleForm } from "@/components/team-forms";
import { requireCustomer } from "@/core/auth/request-context";
import { currentWorkspace } from "@/core/workspaces/current";
import { teamState } from "@/core/workspaces/gate";
import { canManageWorkspace, listMembers, seatsUsed } from "@/core/workspaces/workspaces";
import { PageHeader } from "@/components/ui/page-header";
import { DataList } from "@/components/ui/data-list";
import { paramsOf } from "@/core/list-query";
import { PersonCell } from "@/components/ui/avatar";

export const metadata = { title: "Members and roles · WaallooW" };

export default async function MembersPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { session, tenant, db } = await requireCustomer();
  const search = paramsOf(await searchParams);
  const { current } = await currentWorkspace(db, tenant.id, session.user.id);
  const team = await teamState(db, tenant.id, current);
  if (!team.on) {
    return (
      <div className="max-w-xl space-y-3">
        <h1 className="text-2xl/9.5 font-medium text-ink">Members and roles</h1>
        <p className="text-sm text-neutral-700">Working together is part of the Team plan. <Link href="/app/plan" className="underline">See plans</Link></p>
      </div>
    );
  }
  const members = await listMembers(db, tenant.id, current.workspaceId);
  const used = await seatsUsed(db, tenant.id, current.workspaceId);
  const manage = canManageWorkspace(current.role);
  return (
    <div className="space-y-6">
      <PageHeader title="Members and roles" description={<>{current.name}. {used} of {Number.isFinite(team.limit) ? team.limit : "unlimited"} seats used, counting invites that are waiting. Owner and admin manage the team, member and viewer use the workspace brand kit; only owner and admin can change it.</>} />
      <DataList
        base="/app/team/members" search={search} title="People in this workspace" noun="people" searchLabel="Search people" filename="workspace-members" empty="Nobody else is in this workspace yet."
        rows={members} rowKey={(m) => m.userId} rowLabel={(m) => m.email} searchText={(m) => [m.name, m.email, m.role]}
        columns={[
          { head: "Person", cell: (m) => <PersonCell name={m.name || m.email} line={m.email} /> },
          { head: "Role", cell: (m) => m.role },
          { head: manage ? "Change" : "Actions", actions: true, cell: (m) => (m.role === "owner" ? <span className="text-xs text-muted">Owner</span> : manage ? (
            <div className="flex items-center gap-3"><RoleForm userId={m.userId} role={m.role} email={m.email} /><RemoveMember userId={m.userId} /></div>
          ) : m.userId === session.user.id ? <RemoveMember userId={m.userId} label="Leave" /> : null) },
        ]}
      />
      {manage ? <p className="text-sm"><Link href="/app/team/invites" className="underline">Invite someone</Link></p> : null}
    </div>
  );
}
