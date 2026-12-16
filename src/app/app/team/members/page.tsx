import Link from "next/link";
import { RemoveMember, RoleForm } from "@/components/team-forms";
import { requireCustomer } from "@/core/auth/request-context";
import { currentWorkspace } from "@/core/workspaces/current";
import { teamState } from "@/core/workspaces/gate";
import { canManageWorkspace, listMembers, seatsUsed } from "@/core/workspaces/workspaces";
import { PageHeader } from "@/components/ui/page-header";
import { TableCard } from "@/components/ui/table-card";
import { PersonCell } from "@/components/ui/avatar";

export const metadata = { title: "Members and roles · WaallooW" };

export default async function MembersPage() {
  const { session, tenant, db } = await requireCustomer();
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
      <TableCard title="People in this workspace">
      <table className="w-full text-start text-sm">
        <thead><tr><th>Person</th><th>Role</th><th>{manage ? "Change" : ""}</th></tr></thead>
        <tbody>
          {members.map((m) => (
            <tr key={m.userId} className="border-b border-neutral-100">
              <td><PersonCell name={m.name || m.email} line={m.email} /></td>
              <td>{m.role}</td>
              <td>
                {m.role === "owner" ? <span className="text-xs text-neutral-500">Owner</span> : manage ? (
                  <div className="flex items-center gap-3"><RoleForm userId={m.userId} role={m.role} email={m.email} /><RemoveMember userId={m.userId} /></div>
                ) : m.userId === session.user.id ? <RemoveMember userId={m.userId} label="Leave" /> : null}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      </TableCard>
      {manage ? <p className="text-sm"><Link href="/app/team/invites" className="underline">Invite someone</Link></p> : null}
    </div>
  );
}
