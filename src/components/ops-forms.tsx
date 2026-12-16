"use client";
import { useActionState, type ReactNode } from "react";
import {
  addWebhookAction, cancelJobAction, createApiKeyAction, createTenantAction, removeWebhookAction, retryJobAction, revokeApiKeyAction,
  runJobsNowAction, saveContractAction, saveFlagsAction, saveMaintenanceAction, saveModulesAction, saveOperationsAction, setTenantStatusAction,
  setWebhookActiveAction, type OpsState,
} from "@/core/ops/stage4-actions";
import { buttonClass, inputClass } from "./auth-form-styles";
import { ToggleSwitch } from "./toggle-switch";

type Action = (prev: OpsState, form: FormData) => Promise<OpsState>;
const secondary = "rounded border border-neutral-300 px-3 py-2 text-sm hover:bg-neutral-100";

export const Messages = ({ state, savedText = "Saved." }: { state: OpsState; savedText?: string }) => (
  <>
    {state?.error ? <p role="alert" className="text-sm text-red-600">{state.error}</p> : null}
    {state?.saved && !state.secret ? <p role="status" className="text-sm text-green-700">{savedText}</p> : null}
  </>
);

/** A saved form with a Save button. A new key after a save remounts it, so fields show what is now saved. */
export function Form({ action, formKey, children, button = "Save", savedText }: { action: Action; formKey: string; children: ReactNode; button?: string; savedText?: string }) {
  const [state, run, pending] = useActionState<OpsState, FormData>(action, undefined);
  return (
    <form key={formKey} action={run} className="max-w-xl space-y-4">
      {children}
      <Messages state={state} savedText={savedText} />
      <button type="submit" disabled={pending} className={`${buttonClass} w-auto`}>{button}</button>
    </form>
  );
}

/** Shows a secret once, right after it is made. */
export const ShownOnce = ({ label, value }: { label: string; value: string }) => (
  <div role="status" className="max-w-xl space-y-1 rounded border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
    <p className="font-medium">{label}</p>
    <code className="block break-all rounded bg-white px-2 py-1 font-mono text-xs text-neutral-900" data-testid="shown-once">{value}</code>
    <p>Copy it now. It is not shown again.</p>
  </div>
);

export function FlagsForm({ flags }: { flags: { key: string; label: string; on: boolean }[] }) {
  return (
    <Form action={saveFlagsAction} formKey={JSON.stringify(flags)}>
      {flags.map((f) => <ToggleSwitch key={f.key} label={f.label} name={f.key} defaultChecked={f.on} />)}
    </Form>
  );
}

export function MaintenanceForm({ on, message }: { on: boolean; message: string }) {
  return (
    <Form action={saveMaintenanceAction} formKey={`${on}|${message}`}>
      <ToggleSwitch label="Maintenance" name="on" defaultChecked={on} />
      <label className="block text-sm font-medium">
        Maintenance message
        <textarea name="message" defaultValue={message} rows={3} maxLength={300} className={`${inputClass} mt-1`} />
        <span className="mt-1 block text-xs font-normal text-neutral-600">Shown to visitors and customers while maintenance is on. Blank uses a short default. The Master can still open /admin.</span>
      </label>
    </Form>
  );
}

export function OperationsForm({ retentionDays, freeTries }: { retentionDays: number; freeTries: number }) {
  return (
    <Form action={saveOperationsAction} formKey={`${retentionDays}|${freeTries}`}>
      <label className="block text-sm font-medium">
        Backdrop retention (days)
        <input name="retentionDays" inputMode="numeric" defaultValue={String(retentionDays)} autoComplete="off" className={`${inputClass} mt-1`} />
        <span className="mt-1 block text-xs font-normal text-neutral-600">Free samples and drafts older than this are deleted by the job queue. 0 keeps everything. Backdrops that are bought, or waiting for payment, are never deleted.</span>
      </label>
      <label className="block text-sm font-medium">
        Free tries per day
        <input name="freeTries" inputMode="numeric" defaultValue={String(freeTries)} autoComplete="off" className={`${inputClass} mt-1`} />
        <span className="mt-1 block text-xs font-normal text-neutral-600">Free samples a person can make in a day when their plan sets no number.</span>
      </label>
    </Form>
  );
}

export function ModulesForm({ tenantId, rows }: { tenantId: string; rows: { key: string; name: string; enabled: boolean }[] }) {
  return (
    <Form action={saveModulesAction} formKey={JSON.stringify(rows)}>
      <input type="hidden" name="tenantId" value={tenantId} />
      {rows.map((r) => <ToggleSwitch key={r.key} label={r.name} name={r.key} defaultChecked={r.enabled} />)}
    </Form>
  );
}

export function AddWebhookForm({ events }: { events: [string, string][] }) {
  const [state, run, pending] = useActionState<OpsState, FormData>(addWebhookAction, undefined);
  return (
    <form action={run} className="max-w-xl space-y-4">
      <label className="block text-sm font-medium">
        Endpoint URL
        <input name="url" type="url" placeholder="https://example.com/hooks/waalloow" autoComplete="off" className={`${inputClass} mt-1`} />
      </label>
      <fieldset className="space-y-2">
        <legend className="text-sm font-medium">Events</legend>
        {events.map(([k, label]) => <ToggleSwitch key={k} label={label} name="events" value={k} defaultChecked />)}
      </fieldset>
      <Messages state={state} savedText="Endpoint added." />
      {state?.secret ? <ShownOnce label="Signing secret" value={state.secret} /> : null}
      <button type="submit" disabled={pending} className={`${buttonClass} w-auto`}>Add endpoint</button>
    </form>
  );
}

export function RowForm({ action, fields, label, danger = false }: { action: Action; fields: Record<string, string>; label: string; danger?: boolean }) {
  const [state, run, pending] = useActionState<OpsState, FormData>(action, undefined);
  return (
    <form action={run} className="inline">
      {Object.entries(fields).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
      <button type="submit" disabled={pending} className={danger ? "text-sm text-red-600 underline" : "text-sm underline"}>{label}</button>
      {state?.error ? <span role="alert" className="ms-2 text-xs text-red-600">{state.error}</span> : null}
    </form>
  );
}
export const ToggleEndpoint = ({ id, active }: { id: string; active: boolean }) => <RowForm action={setWebhookActiveAction} fields={{ id, active: active ? "0" : "1" }} label={active ? "Turn off" : "Turn on"} />;
export const RemoveEndpoint = ({ id }: { id: string }) => <RowForm action={removeWebhookAction} fields={{ id }} label="Remove" danger />;
export const RevokeKey = ({ id }: { id: string }) => <RowForm action={revokeApiKeyAction} fields={{ id }} label="Revoke" danger />;
export const RetryJob = ({ id }: { id: string }) => <RowForm action={retryJobAction} fields={{ id }} label="Retry" />;
export const CancelJob = ({ id }: { id: string }) => <RowForm action={cancelJobAction} fields={{ id }} label="Cancel" danger />;

export function CreateKeyForm({ scopes }: { scopes: [string, string][] }) {
  const [state, run, pending] = useActionState<OpsState, FormData>(createApiKeyAction, undefined);
  return (
    <form action={run} className="max-w-xl space-y-4">
      <label className="block text-sm font-medium">
        Key name
        <input name="name" maxLength={80} placeholder="Zapier" autoComplete="off" className={`${inputClass} mt-1`} />
      </label>
      <fieldset className="space-y-2">
        <legend className="text-sm font-medium">What the key may do</legend>
        {scopes.map(([k, label]) => <ToggleSwitch key={k} label={label} name="scopes" value={k} defaultChecked />)}
      </fieldset>
      <Messages state={state} savedText="Key created." />
      {state?.secret ? <ShownOnce label="Your new key" value={state.secret} /> : null}
      <button type="submit" disabled={pending} className={`${buttonClass} w-auto`}>Create key</button>
    </form>
  );
}

export function RunNowForm() {
  const [state, run, pending] = useActionState<OpsState, FormData>(runJobsNowAction, undefined);
  return (
    <form action={run} className="flex items-center gap-3">
      <button type="submit" disabled={pending} className={secondary}>Run now</button>
      {state?.error ? <span role="alert" className="text-sm text-red-600">{state.error}</span> : null}
      {state?.saved ? <span role="status" className="text-sm text-green-700">Done.</span> : null}
    </form>
  );
}

const field = (label: string, name: string, opts: { defaultValue?: string; placeholder?: string; hint?: string; type?: string } = {}) => (
  <label key={name} className="block text-sm font-medium">
    {label}
    <input name={name} type={opts.type ?? "text"} defaultValue={opts.defaultValue ?? ""} placeholder={opts.placeholder} autoComplete="off" className={`${inputClass} mt-1`} />
    {opts.hint ? <span className="mt-1 block text-xs font-normal text-neutral-600">{opts.hint}</span> : null}
  </label>
);

export function CreateTenantForm({ types }: { types: [string, string][] }) {
  const [state, run, pending] = useActionState<OpsState, FormData>(createTenantAction, undefined);
  return (
    <form action={run} className="max-w-xl space-y-4">
      {field("Tenant name", "name")}
      <label className="block text-sm font-medium">
        Type
        <select name="type" className={`${inputClass} mt-1`} defaultValue="white_label">
          {types.map(([k, label]) => <option key={k} value={k}>{label}</option>)}
        </select>
      </label>
      {field("Contact email", "contactEmail", { type: "email" })}
      {field("Country", "country", { placeholder: "TH", hint: "Two letters." })}
      {field("Currency", "currency", { placeholder: "USD", hint: "Three letters." })}
      {field("Time zone", "timezone", { placeholder: "Asia/Bangkok" })}
      {field("Language", "language", { placeholder: "en" })}
      {field("Domain", "domain", { placeholder: "shop.example.com", hint: "Optional. Not verified until DNS is checked." })}
      <h3 className="pt-2 font-medium">Contract</h3>
      {field("Contract start", "startsAt", { placeholder: "2026-12-31", hint: "A date, year-month-day." })}
      {field("Contract term (months)", "termMonths")}
      <label className="block text-sm font-medium">Notes<textarea name="notes" rows={3} maxLength={2000} className={`${inputClass} mt-1`} /></label>
      {field("First admin email", "firstAdminEmail", { type: "email", hint: "If this person already has an account they become the tenant owner now. Otherwise the address is kept on the tenant for later." })}
      <Messages state={state} />
      <button type="submit" disabled={pending} className={`${buttonClass} w-auto`}>Create tenant</button>
    </form>
  );
}

export function ContractForm({ tenantId, startsAt, termMonths, renewsAt, notes }: { tenantId: string; startsAt: string; termMonths: string; renewsAt: string; notes: string }) {
  return (
    <Form action={saveContractAction} formKey={[startsAt, termMonths, renewsAt, notes].join("|")}>
      <input type="hidden" name="tenantId" value={tenantId} />
      {field("Contract start", "startsAt", { defaultValue: startsAt, placeholder: "2026-12-31" })}
      {field("Contract term (months)", "termMonths", { defaultValue: termMonths })}
      {field("Renewal date", "renewsAt", { defaultValue: renewsAt, placeholder: "2027-12-31", hint: "Blank works it out from the start and term." })}
      <label className="block text-sm font-medium">Notes<textarea name="notes" defaultValue={notes} rows={4} maxLength={2000} className={`${inputClass} mt-1`} /></label>
    </Form>
  );
}

export function StatusForm({ tenantId, status }: { tenantId: string; status: string }) {
  const next = status === "active" ? "suspended" : "active";
  const [state, run, pending] = useActionState<OpsState, FormData>(setTenantStatusAction, undefined);
  return (
    <form action={run} className="flex items-center gap-3">
      <input type="hidden" name="tenantId" value={tenantId} />
      <input type="hidden" name="status" value={next} />
      <button type="submit" disabled={pending} className={secondary}>{status === "active" ? "Suspend" : "Reactivate"}</button>
      {state?.error ? <span role="alert" className="text-sm text-red-600">{state.error}</span> : null}
    </form>
  );
}
