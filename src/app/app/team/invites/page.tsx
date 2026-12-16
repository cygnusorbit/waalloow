import Link from "next/link";
import { InviteForm, RevokeInvite } from "@/components/team-forms";
import { requireCustomer } from "@/core/auth/request-context";
import { formatDate, getLocale } from "@/core/settings/locale";
import { currentWorkspace } from "@/core/workspaces/current";
import { teamState } from "@/core/workspaces/gate";
import { canManageWorkspace, listInvites } from "@/core/workspaces/workspaces";

export const metadata = { title: "Invites · WaallooW" };

export default async function InvitesPage() {
  const { session, tenant, db } = await requireCustomer();
  const { current } = await currentWorkspace(db, tenant.id, session.user.id);
  const team = await teamState(db, tenant.id, current);
  if (!team.on) {
    return (
      <div className="max-w-xl space-y-3">
        <h1 className="text-2xl font-semibold">Invites</h1>
        <p className="text-sm text-neutral-700">Inviting people is part of the Team plan. <Link href="/app/plan" className="underline">See plans</Link></p>
      </div>
    );
  }
  if (!canManageWorkspace(current.role)) {
    return (
      <div className="max-w-xl space-y-3">
        <h1 className="text-2xl font-semibold">Invites</h1>
        <p className="text-sm text-neutral-700">Only a workspace owner or admin can invite people.</p>
      </div>
    );
  }
  const locale = await getLocale(db, tenant.id);
  const pending = await listInvites(db, tenant.id, current.workspaceId);
  return (
    <div className="max-w-3xl space-y-8">
      <div>
        <h1 className="text-2xl font-semibold">Invites</h1>
        <p className="mt-1 max-w-xl text-sm text-neutral-600">Each invite is for one email address and works for 7 days. The person must sign in with that address to accept.</p>
      </div>
      <InviteForm />
      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Waiting for an answer</h2>
        {pending.length === 0 ? <p className="text-sm text-neutral-600">No invites waiting.</p> : (
          <table className="w-full text-start text-sm">
            <thead><tr className="border-b border-neutral-200 text-xs uppercase text-neutral-500"><th className="py-2 pe-4">Email</th><th className="py-2 pe-4">Role</th><th className="py-2 pe-4">Expires</th><th /></tr></thead>
            <tbody>
              {pending.map((i) => (
                <tr key={i.id} className="border-b border-neutral-100"><td className="py-2 pe-4">{i.email}</td><td className="py-2 pe-4">{i.role}</td><td className="py-2 pe-4">{formatDate(i.expiresAt, locale)}</td><td className="py-2"><RevokeInvite id={i.id} /></td></tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}
