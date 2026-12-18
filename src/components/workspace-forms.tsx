"use client";
import { useActionState } from "react";
import { createWorkspaceAction, deleteOwnWorkspaceAction, renameWorkspaceAction, transferWorkspaceAction, type ManageState } from "@/core/workspaces/manage-actions";
import { ConfirmDelete } from "./ui/confirm-delete";
import { SelectField, TextField } from "./platform-settings-forms";
import { FormCard, FormMessage } from "./ui/form-card";

const Msg = ({ state, ok }: { state: ManageState; ok: string }) =>
  state?.error ? <FormMessage kind="error">{state.error}</FormMessage> : state?.saved ? <FormMessage kind="saved">{ok}</FormMessage> : null;

export function CreateWorkspaceForm() {
  const [state, run, pending] = useActionState<ManageState, FormData>(createWorkspaceAction, undefined);
  return (
    <form action={run} key={state?.saved ? "done" : "new"}>
      <FormCard bare button="Create workspace" pending={pending} messages={<Msg state={state} ok="Workspace created. You are working in it now." />}>
        <TextField label="Workspace name" name="name" required defaultValue="" maxLength={80} />
      </FormCard>
    </form>
  );
}

export function RenameWorkspaceForm({ name }: { name: string }) {
  const [state, run, pending] = useActionState<ManageState, FormData>(renameWorkspaceAction, undefined);
  return (
    <form action={run} key={name}>
      <FormCard bare button="Rename" pending={pending} messages={<Msg state={state} ok="Renamed." />}>
        <TextField label="Workspace name" name="name" required defaultValue={name} maxLength={80} />
      </FormCard>
    </form>
  );
}

export function TransferWorkspaceForm({ people }: { people: { value: string; label: string }[] }) {
  const [state, run, pending] = useActionState<ManageState, FormData>(transferWorkspaceAction, undefined);
  return (
    <form action={run}>
      <FormCard bare button="Hand over" pending={pending} messages={<Msg state={state} ok="Handed over. You stay on as admin." />}>
        <SelectField label="New owner" name="newOwner" defaultValue="" options={[{ value: "", label: "Choose a member" }, ...people]} />
      </FormCard>
    </form>
  );
}

export function DeleteWorkspaceButton({ name }: { name: string }) {
  return <ConfirmDelete name={name} label="Delete this workspace" size="md" warning="Its members, invites, brand kit, Shared library and files are deleted for everyone." onDelete={deleteOwnWorkspaceAction} />;
}
