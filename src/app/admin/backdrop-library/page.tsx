import { BackdropRowActions, AddBackdropForm } from "@/components/backdrop-library-forms";
import { Badge } from "@/components/ui/badge";
import { ModalButton } from "@/components/ui/modal";
import { PageHeader } from "@/components/ui/page-header";
import { TableCard } from "@/components/ui/table-card";
import { requireMaster } from "@/core/auth/require-master";
import { getRequestTenant } from "@/core/auth/request-context";
import { getDb } from "@/core/db/client";
import { listBackdrops } from "@/modules/backscreen/library";

export default async function BackdropLibraryPage() {
  await requireMaster();
  const { tenant } = await getRequestTenant();
  const backdrops = await listBackdrops(getDb(), tenant.id);
  const on = backdrops.filter((b) => b.enabled).length;
  return (
    <div className="space-y-6">
      <PageHeader title="Backdrop library" description="The pictures visitors choose from when they make a free backdrop. Mark where the logo goes on each one; our code places the logo there, so it is always exact." />
      <TableCard
        title="Backdrops"
        subtitle={`${on} of ${backdrops.length} are on. Only backdrops that are on can be picked.`}
        actions={<ModalButton icon="plus" text="Add backdrop" label="Add backdrop" title="Add backdrop"><AddBackdropForm /></ModalButton>}
      >
        {backdrops.length === 0 ? <p className="px-6 py-5 text-[0.9375rem] text-muted">No backdrops yet. Add the first one.</p> : (
          <table className="w-full text-start text-sm">
            <thead><tr><th>Picture</th><th>Name</th><th>Status</th><th>Actions</th></tr></thead>
            <tbody>
              {backdrops.map((b) => (
                <tr key={b.id} className="align-middle">
                  <td>
                    <div className="relative aspect-video w-40 overflow-hidden rounded-md bg-neutral-200">
                      {/* eslint-disable-next-line @next/next/no-img-element -- served by our own route, already 640 px wide */}
                      <img src={`/api/backdrops/${b.id}/thumb`} alt="" className="absolute inset-0 h-full w-full object-cover" />
                      <span aria-hidden="true" className="absolute rounded-sm border border-primary bg-primary/25" style={{ left: `${b.wall.x / 10}%`, top: `${b.wall.y / 10}%`, width: `${b.wall.w / 10}%`, height: `${b.wall.h / 10}%` }} />
                    </div>
                  </td>
                  <td className="font-medium">{b.name}</td>
                  <td>{b.enabled ? <Badge tone="success">On</Badge> : <Badge tone="neutral">Off</Badge>}</td>
                  <td><BackdropRowActions b={{ id: b.id, name: b.name, enabled: b.enabled, wall: b.wall }} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </TableCard>
    </div>
  );
}
