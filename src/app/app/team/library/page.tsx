import Link from "next/link";
import { RemoveLibraryItem, ShareBackdropForm } from "@/components/library-forms";
import { PageHeader } from "@/components/ui/page-header";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { requireCustomer } from "@/core/auth/request-context";
import { currentWorkspace } from "@/core/workspaces/current";
import { teamState } from "@/core/workspaces/gate";
import { listLibrary } from "@/core/workspaces/library";
import { canAddToLibrary, canRemoveFromLibrary } from "@/core/workspaces/library-rules";
import { listMembers } from "@/core/workspaces/workspaces";
import { listProjects } from "@/modules/backscreen/service";

export const metadata = { title: "Shared library · WaallooW" };

export default async function SharedLibraryPage() {
  const { session, tenant, db } = await requireCustomer();
  const { current } = await currentWorkspace(db, tenant.id, session.user.id);
  const team = await teamState(db, tenant.id, current);
  if (!team.on) {
    return (
      <div className="max-w-xl space-y-3">
        <h1 className="text-2xl/9.5 font-medium text-ink">Shared library</h1>
        <p className="text-sm text-neutral-700">Working together is part of the Team plan. <Link href="/app/plan" className="underline">See plans</Link></p>
      </div>
    );
  }
  const [items, members, mine] = await Promise.all([listLibrary(db, tenant.id, current.workspaceId), listMembers(db, tenant.id, current.workspaceId), listProjects(db, tenant.id, session.user.id)]);
  const who = new Map(members.map((m) => [m.userId, m.name || m.email]));
  const shared = new Set(items.map((i) => i.projectId));
  const options = mine.filter((p) => p.status !== "draft" && !shared.has(p.id)).map((p) => ({ id: p.id, label: p.brandName }));
  return (
    <div className="space-y-6">
      <PageHeader title="Shared library" description={<>{current.name}. Backdrops that people in this workspace chose to share. Everyone here can see the free sample; the full-quality file stays with the person who made it.</>} />
      {canAddToLibrary(current.role) ? (
        <Card>
          <CardHeader title="Share a backdrop" />
          <CardBody className="pt-0">{options.length ? <ShareBackdropForm options={options} /> : <p className="text-[0.9375rem] text-muted">You have no backdrop left to share. Make one first.</p>}</CardBody>
        </Card>
      ) : null}
      {items.length ? (
        <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((i) => (
            <li key={i.id}>
              <Card className="h-full">
                <CardBody className="space-y-2">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={`/app/team/library/${i.id}/file`} alt={`${i.name} backdrop sample`} className="aspect-video w-full rounded-md border border-border object-cover" />
                  <p className="font-medium text-ink">{i.name}</p>
                  <p className="text-[0.8125rem] text-muted">Shared by {who.get(i.sharedBy) ?? "a former member"} on {i.createdAt.toISOString().slice(0, 10)}</p>
                  {canRemoveFromLibrary(current.role, i.sharedBy, session.user.id) ? <RemoveLibraryItem id={i.id} name={i.name} /> : null}
                </CardBody>
              </Card>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-[0.9375rem] text-muted">Nothing is shared yet.</p>
      )}
    </div>
  );
}
