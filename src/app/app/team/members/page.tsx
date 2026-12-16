import Link from "next/link";
import { RemoveMember, RoleForm } from "@/components/team-forms";
import { requireCustomer } from "@/core/auth/request-context";
import { currentWorkspace } from "@/core/workspaces/current";
import { teamState } from "@/core/workspaces/gate";
import { canManageWorkspace, listMembers, seatsUsed } from "@/core/workspaces/workspaces";

export const metadata = { title: "Members and roles · WaallooW" };

export default async function MembersPage() {
  const { session, tenant, db } = await requireCustomer();
  const { current } = await currentWorkspace(db, tenant.id, session.user.id);
  const team = await teamState(db, tenant.id, current);
  if (!team.on) {
    return (
      <div className="max-w-xl space-y-3">
        <h1 className="text-2xl font-semibold">Members and roles</h1>
        <p className="text-sm text-neutral-700">Working together is part of the Team plan. <Link href="/app/plan" className="underline">See plans</Link></p>
      </div>
    );
  }
  const members = await listMembers(db, tenant.id, current.workspaceId);
  const used = await seatsUsed(db, tenant.id, current.workspaceId);
  const manage = canManageWorkspace(current.role);
  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Members and roles</h1>
        <p className="mt-1 text-sm text-neutral-600">{current.name}. {used} of {Number.isFinite(team.limit) ? team.limit : "unlimited"} seats used, counting invites that are waiting. Owner and admin manage the team, member and viewer use the workspace brand kit; only owner and admin can change it.</p>
      </div>
      <table className="w-full text-start text-sm">
        <thead><tr className="border-b border-neutral-200 text-xs uppercase text-neutral-500"><th className="py-2 pe-4">Person</th><th className="py-2 pe-4">Role</th><th className="py-2">{manage ? "Change" : ""}</th></tr></thead>
        <tbody>
          {members.map((m) => (
            <tr key={m.userId} className="border-b border-neutral-100">
              <td className="py-2 pe-4">{m.name} <span className="text-neutral-500">{m.email}</span></td>
              <td className="py-2 pe-4">{m.role}</td>
              <td className="py-2">
                {m.role === "owner" ? <span className="text-xs text-neutral-500">Owner</span> : manage ? (
                  <div className="flex items-center gap-3"><RoleForm userId={m.userId} role={m.role} email={m.email} /><RemoveMember userId={m.userId} /></div>
                ) : m.userId === session.user.id ? <RemoveMember userId={m.userId} label="Leave" /> : null}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {manage ? <p className="text-sm"><Link href="/app/team/invites" className="underline">Invite someone</Link></p> : null}
    </div>
  );
}
