"use client";
import { useActionState } from "react";
import { changeRoleAction, inviteAction, removeLogoAction, removeMemberAction, revokeInviteAction, saveBrandKitAction, type TeamState } from "@/core/workspaces/actions";
import { inputClass } from "./auth-form-styles";
import { SelectField, TextField } from "./platform-settings-forms";
import { buttonStyles } from "./ui/button";
import { Card, CardBody, CardHeader } from "./ui/card";
import { Field as FormRow, FormActions, FormGrid } from "./ui/field";
import { FormCard, FormMessage } from "./ui/form-card";
import { ToggleSwitch } from "./toggle-switch";

const Msg = ({ state, ok }: { state: TeamState; ok: string }) =>
  state?.error ? <FormMessage kind="error">{state.error}</FormMessage> : state?.saved ? <FormMessage kind="saved">{ok}</FormMessage> : null;

const ROLES = [{ value: "admin", label: "admin" }, { value: "member", label: "member" }, { value: "viewer", label: "viewer" }];
const FILE_INPUT = "block w-full text-[0.9375rem] text-ink file:me-3 file:cursor-pointer file:rounded-md file:border-0 file:bg-primary/10 file:px-4 file:py-2 file:text-[0.9375rem] file:font-medium file:text-primary hover:file:bg-primary/20";

/** Inside the card the invites page already draws. */
export function InviteForm() {
  const [state, run, pending] = useActionState<TeamState, FormData>(inviteAction, undefined);
  const messages = (
    <>
      <Msg state={state} ok="Invite created." />
      {state?.link ? (
        <div role="status" className="space-y-1 rounded-md border border-warning-ink/40 bg-warning-ink/10 p-3 text-[0.8125rem] text-ink">
          <p className="font-medium">Invite link</p>
          <code className="block break-all rounded-sm bg-card px-2 py-1 font-mono text-xs text-ink" data-testid="shown-once">{state.link}</code>
          <p>{state.note} The link is not shown again.</p>
        </div>
      ) : null}
    </>
  );
  return (
    <form action={run}>
      <FormCard bare button="Send invite" pending={pending} messages={messages}>
        <TextField label="Email address" name="email" type="email" required defaultValue="" />
        <SelectField label="Role" name="role" defaultValue="member" options={ROLES} />
      </FormCard>
    </form>
  );
}

type RowAction = (prev: TeamState, form: FormData) => Promise<TeamState>;
export function RowButton({ action, fields, label, danger = false }: { action: RowAction; fields: Record<string, string>; label: string; danger?: boolean }) {
  const [state, run, pending] = useActionState<TeamState, FormData>(action, undefined);
  return (
    <form action={run} className="inline">
      {Object.entries(fields).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
      <button type="submit" disabled={pending} className={danger ? "text-[0.8125rem] text-danger-ink underline" : "text-[0.8125rem] underline"}>{label}</button>
      {state?.error ? <span role="alert" className="ms-2 text-xs text-danger-ink">{state.error}</span> : null}
    </form>
  );
}
export const RevokeInvite = ({ id }: { id: string }) => <RowButton action={revokeInviteAction} fields={{ id }} label="Revoke" danger />;
export const RemoveMember = ({ userId, label = "Remove" }: { userId: string; label?: string }) => <RowButton action={removeMemberAction} fields={{ userId }} label={label} danger />;

export function RoleForm({ userId, role, email }: { userId: string; role: string; email: string }) {
  const [state, run, pending] = useActionState<TeamState, FormData>(changeRoleAction, undefined);
  return (
    <form action={run} className="flex items-center gap-2">
      <input type="hidden" name="userId" value={userId} />
      <select name="role" defaultValue={role} aria-label={`Role for ${email}`} className={`${inputClass} w-auto`}>{ROLES.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}</select>
      <button type="submit" disabled={pending} className={buttonStyles("secondary", "sm")}>Save</button>
      {state?.error ? <span role="alert" className="text-xs text-danger-ink">{state.error}</span> : state?.saved ? <span role="status" className="text-xs text-success-ink">Saved.</span> : null}
    </form>
  );
}

export function BrandKitForm({ kit, styles, canEdit }: { kit: { brandName: string; brandColor: string; hasLogo: boolean; approvedStyles: string[]; lockColor: boolean; lockStyles: boolean }; styles: { value: string; label: string }[]; canEdit: boolean }) {
  const [state, run, pending] = useActionState<TeamState, FormData>(saveBrandKitAction, undefined);
  const [rmState, rmRun, rmPending] = useActionState<TeamState>(removeLogoAction, undefined);
  return (
    <div className="space-y-6">
      <form key={JSON.stringify(kit)} action={run} className="space-y-6">
        <fieldset disabled={!canEdit} className="min-w-0 space-y-6">
          <Card id="logos-colors">
            <CardHeader title="Logos and colors" />
            <CardBody className="pt-0">
              <FormGrid>
                <TextField label="Brand name" name="brandName" maxLength={80} defaultValue={kit.brandName} />
                <TextField label="Brand color" name="brandColor" maxLength={7} placeholder="#336699" defaultValue={kit.brandColor} />
                <FormRow wide label="Logo (PNG, JPG or WebP, up to 500 KB)" htmlFor="brand-logo" hint={kit.hasLogo ? "A logo is saved and is used on new backdrops when no other logo is given." : "No logo saved yet."}>
                  <input id="brand-logo" name="logo" type="file" accept="image/png,image/jpeg,image/webp" className={FILE_INPUT} />
                </FormRow>
              </FormGrid>
            </CardBody>
          </Card>
          <Card id="approved-styles">
            <CardHeader title="Approved styles" subtitle="The room styles your team may use." />
            <CardBody className="space-y-3 pt-0">
              {styles.map((s) => <ToggleSwitch key={s.value} label={s.label} name="approvedStyles" value={s.value} defaultChecked={kit.approvedStyles.includes(s.value)} />)}
            </CardBody>
          </Card>
          <Card id="locked-rules">
            <CardHeader title="Locked rules" />
            <CardBody className="space-y-3 pt-0">
              <ToggleSwitch label="Use the brand color on every backdrop" name="lockColor" defaultChecked={kit.lockColor} />
              <ToggleSwitch label="Only allow the approved styles" name="lockStyles" defaultChecked={kit.lockStyles} />
            </CardBody>
          </Card>
        </fieldset>
        <Msg state={state} ok="Brand kit saved." />
        {canEdit ? (
          <FormActions>
            <button type="submit" disabled={pending} className={buttonStyles("primary", "md", "ml-auto")}>Save brand kit</button>
          </FormActions>
        ) : <p className="text-[0.9375rem] text-muted">Only a workspace owner or admin can change the brand kit.</p>}
      </form>
      {canEdit && kit.hasLogo ? (
        <form action={rmRun} className="space-y-2">
          <Msg state={rmState} ok="Logo removed." />
          <button type="submit" disabled={rmPending} className={buttonStyles("secondary", "md")}>Remove logo</button>
        </form>
      ) : null}
    </div>
  );
}
