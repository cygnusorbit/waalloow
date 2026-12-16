"use client";
import { useActionState } from "react";
import { changeRoleAction, inviteAction, removeLogoAction, removeMemberAction, revokeInviteAction, saveBrandKitAction, type TeamState } from "@/core/workspaces/actions";
import { buttonClass, inputClass } from "./auth-form-styles";
import { ToggleSwitch } from "./toggle-switch";

const Msg = ({ state, ok }: { state: TeamState; ok: string }) =>
  state?.error ? <p role="alert" className="text-sm text-red-600">{state.error}</p> : state?.saved ? <p role="status" className="text-sm text-green-700">{ok}</p> : null;

export function InviteForm() {
  const [state, run, pending] = useActionState<TeamState, FormData>(inviteAction, undefined);
  return (
    <form action={run} className="max-w-xl space-y-4">
      <label className="block text-sm font-medium">Email address<input name="email" type="email" required autoComplete="off" className={`${inputClass} mt-1`} /></label>
      <label className="block text-sm font-medium">
        Role
        <select name="role" defaultValue="member" className={`${inputClass} mt-1`}>
          <option value="admin">admin</option><option value="member">member</option><option value="viewer">viewer</option>
        </select>
      </label>
      <Msg state={state} ok="Invite created." />
      {state?.link ? (
        <div role="status" className="space-y-1 rounded border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
          <p className="font-medium">Invite link</p>
          <code className="block break-all rounded bg-white px-2 py-1 font-mono text-xs text-neutral-900" data-testid="shown-once">{state.link}</code>
          <p>{state.note} The link is not shown again.</p>
        </div>
      ) : null}
      <button type="submit" disabled={pending} className={`${buttonClass} w-auto`}>Send invite</button>
    </form>
  );
}

type RowAction = (prev: TeamState, form: FormData) => Promise<TeamState>;
export function RowButton({ action, fields, label, danger = false }: { action: RowAction; fields: Record<string, string>; label: string; danger?: boolean }) {
  const [state, run, pending] = useActionState<TeamState, FormData>(action, undefined);
  return (
    <form action={run} className="inline">
      {Object.entries(fields).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
      <button type="submit" disabled={pending} className={danger ? "text-sm text-red-600 underline" : "text-sm underline"}>{label}</button>
      {state?.error ? <span role="alert" className="ms-2 text-xs text-red-600">{state.error}</span> : null}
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
      <select name="role" defaultValue={role} aria-label={`Role for ${email}`} className="rounded border border-neutral-300 px-2 py-1 text-xs"><option value="admin">admin</option><option value="member">member</option><option value="viewer">viewer</option></select>
      <button type="submit" disabled={pending} className="rounded border border-neutral-300 px-2 py-1 text-xs font-medium hover:bg-neutral-100">Save</button>
      {state?.error ? <span role="alert" className="text-xs text-red-600">{state.error}</span> : state?.saved ? <span role="status" className="text-xs text-green-700">Saved.</span> : null}
    </form>
  );
}

export function BrandKitForm({ kit, styles, canEdit }: { kit: { brandName: string; brandColor: string; hasLogo: boolean; approvedStyles: string[]; lockColor: boolean; lockStyles: boolean }; styles: { value: string; label: string }[]; canEdit: boolean }) {
  const [state, run, pending] = useActionState<TeamState, FormData>(saveBrandKitAction, undefined);
  const [rmState, rmRun, rmPending] = useActionState<TeamState>(removeLogoAction, undefined);
  const h2 = "text-lg font-semibold";
  return (
    <div className="max-w-xl space-y-8">
      <form key={JSON.stringify(kit)} action={run} className="space-y-8">
        <fieldset disabled={!canEdit} className="space-y-8">
          <section id="logos-colors" className="space-y-3">
            <h2 className={h2}>Logos and colors</h2>
            <label className="block text-sm font-medium">Brand name<input name="brandName" maxLength={80} defaultValue={kit.brandName} className={`${inputClass} mt-1`} /></label>
            <label className="block text-sm font-medium">Brand color<input name="brandColor" defaultValue={kit.brandColor} placeholder="#336699" maxLength={7} autoComplete="off" className={`${inputClass} mt-1`} /></label>
            <label className="block text-sm font-medium">Logo (PNG, JPG or WebP, up to 500 KB)<input name="logo" type="file" accept="image/png,image/jpeg,image/webp" className={`${inputClass} mt-1`} /></label>
            <p className="text-sm text-neutral-600">{kit.hasLogo ? "A logo is saved and is used on new backdrops when no other logo is given." : "No logo saved yet."}</p>
          </section>
          <section id="approved-styles" className="space-y-3">
            <h2 className={h2}>Approved styles</h2>
            <p className="text-sm text-neutral-600">The room styles your team may use.</p>
            {styles.map((s) => <ToggleSwitch key={s.value} label={s.label} name="approvedStyles" value={s.value} defaultChecked={kit.approvedStyles.includes(s.value)} />)}
          </section>
          <section id="locked-rules" className="space-y-3">
            <h2 className={h2}>Locked rules</h2>
            <ToggleSwitch label="Use the brand color on every backdrop" name="lockColor" defaultChecked={kit.lockColor} />
            <ToggleSwitch label="Only allow the approved styles" name="lockStyles" defaultChecked={kit.lockStyles} />
          </section>
        </fieldset>
        <Msg state={state} ok="Brand kit saved." />
        {canEdit ? <button type="submit" disabled={pending} className={`${buttonClass} w-auto`}>Save brand kit</button> : <p className="text-sm text-neutral-600">Only a workspace owner or admin can change the brand kit.</p>}
      </form>
      {canEdit && kit.hasLogo ? (
        <form action={rmRun} className="space-y-2">
          <Msg state={rmState} ok="Logo removed." />
          <button type="submit" disabled={rmPending} className="rounded border border-neutral-300 px-3 py-2 text-sm hover:bg-neutral-100">Remove logo</button>
        </form>
      ) : null}
    </div>
  );
}
