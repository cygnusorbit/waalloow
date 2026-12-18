import { CreateWorkspaceForm, DeleteWorkspaceButton, RenameWorkspaceForm, TransferWorkspaceForm } from "@/components/workspace-forms";
import { PageHeader } from "@/components/ui/page-header";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { requireCustomer } from "@/core/auth/request-context";
import { currentWorkspace } from "@/core/workspaces/current";
import { canDeleteWorkspace, canRenameWorkspace, canTransferWorkspace } from "@/core/workspaces/workspace-rules";
import { listMembers } from "@/core/workspaces/workspaces";

export const metadata = { title: "Workspaces · WaallooW" };

export default async function WorkspacesPage() {
  const { session, tenant, db } = await requireCustomer();
  const { current, list } = await currentWorkspace(db, tenant.id, session.user.id);
  const members = canTransferWorkspace(current.role, current.personal) ? (await listMembers(db, tenant.id, current.workspaceId)).filter((m) => m.userId !== session.user.id) : [];
  return (
    <div className="space-y-6">
      <PageHeader title="Workspaces" description={<>You are in {current.name}. You belong to {list.length} {list.length === 1 ? "workspace" : "workspaces"}; switch between them from the workspace switcher.</>} />
      {canRenameWorkspace(current.role) ? (
        <Card>
          <CardHeader title="Rename this workspace" />
          <CardBody className="pt-0"><RenameWorkspaceForm name={current.name} /></CardBody>
        </Card>
      ) : null}
      <Card>
        <CardHeader title="Create a workspace" />
        <CardBody className="space-y-3 pt-0">
          <p className="text-[0.9375rem] text-muted">A separate place for another team or client. How many you can have depends on your plan.</p>
          <CreateWorkspaceForm />
        </CardBody>
      </Card>
      {canTransferWorkspace(current.role, current.personal) ? (
        <Card>
          <CardHeader title="Hand this workspace over" />
          <CardBody className="space-y-3 pt-0">
            <p className="text-[0.9375rem] text-muted">The new owner takes over the seats and plan limits of this workspace, and you stay on as admin.</p>
            {members.length ? <TransferWorkspaceForm people={members.map((m) => ({ value: m.userId, label: m.name || m.email }))} /> : <p className="text-[0.9375rem] text-muted">Invite someone to this workspace first.</p>}
          </CardBody>
        </Card>
      ) : null}
      {canDeleteWorkspace(current.role, current.personal) ? (
        <Card>
          <CardHeader title="Delete this workspace" />
          <CardBody className="space-y-3 pt-0">
            <p className="text-[0.9375rem] text-muted">Removes {current.name} for everyone in it. You go back to your own workspace.</p>
            <DeleteWorkspaceButton name={current.name} />
          </CardBody>
        </Card>
      ) : null}
    </div>
  );
}
