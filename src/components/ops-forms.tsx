"use client";
import { useActionState, type ReactNode } from "react";
import {
  saveStaffTwoFactorAction, addWebhookAction, cancelJobAction, createApiKeyAction, createTenantAction, issueTenantInvoiceAction, markTenantInvoicePaidAction, voidTenantInvoiceAction, removeWebhookAction, retryJobAction, revokeApiKeyAction,
  runJobsNowAction, saveContractAction, saveFlagsAction, saveMaintenanceAction, saveModulesAction, saveOperationsAction, setTenantStatusAction,
  setWebhookActiveAction, type OpsState,
} from "@/core/ops/stage4-actions";
import { SelectField, SwitchRow, TextAreaField, TextField } from "./platform-settings-forms";
import { buttonStyles } from "./ui/button";
import { FormCard, FormMessage } from "./ui/form-card";
import { ToggleSwitch } from "./toggle-switch";

type Action = (prev: OpsState, form: FormData) => Promise<OpsState>;
const secondary = buttonStyles("secondary", "sm");
const LEGEND = "mb-2 text-[0.8125rem] text-ink";
/** A card heading for the forms that sit alone on a page. */
type Head = { title?: string; subtitle?: string };

export const Messages = ({ state, savedText = "Saved." }: { state: OpsState; savedText?: string }) => (
  <>
    {state?.error ? <FormMessage kind="error">{state.error}</FormMessage> : null}
    {state?.saved && !state.secret ? <FormMessage kind="saved">{savedText}</FormMessage> : null}
  </>
);

/** A saved form with a Save button. A new key after a save remounts it, so fields show what is now saved. */
export function Form({ action, formKey, children, button = "Save", savedText, title, subtitle }: Head & { action: Action; formKey: string; children: ReactNode; button?: string; savedText?: string }) {
  const [state, run, pending] = useActionState<OpsState, FormData>(action, undefined);
  return (
    <form key={formKey} action={run}>
      <FormCard title={title} subtitle={subtitle} button={button} pending={pending} messages={<Messages state={state} savedText={savedText} />}>{children}</FormCard>
    </form>
  );
}

/** Shows a secret once, right after it is made. */
export const ShownOnce = ({ label, value }: { label: string; value: string }) => (
  <div role="status" className="space-y-1 rounded-md border border-warning-ink/40 bg-warning-ink/10 p-3 text-[0.8125rem] text-ink md:col-span-2">
    <p className="font-medium">{label}</p>
    <code className="block break-all rounded-sm bg-card px-2 py-1 font-mono text-xs text-ink" data-testid="shown-once">{value}</code>
    <p>Copy it now. It is not shown again.</p>
  </div>
);

export function FlagsForm({ flags, title, subtitle }: Head & { flags: { key: string; label: string; on: boolean }[] }) {
  return (
    <Form action={saveFlagsAction} formKey={JSON.stringify(flags)} title={title} subtitle={subtitle}>
      {flags.map((f) => <SwitchRow key={f.key}><ToggleSwitch label={f.label} name={f.key} defaultChecked={f.on} /></SwitchRow>)}
    </Form>
  );
}

export function MaintenanceForm({ on, message, title, subtitle }: Head & { on: boolean; message: string }) {
  return (
    <Form action={saveMaintenanceAction} formKey={`${on}|${message}`} title={title} subtitle={subtitle}>
      <SwitchRow><ToggleSwitch label="Maintenance" name="on" defaultChecked={on} /></SwitchRow>
      <TextAreaField label="Maintenance message" name="message" defaultValue={message} rows={3} maxLength={300} hint="Shown to visitors and customers while maintenance is on. Blank uses a short default. The Master can still open /admin." />
    </Form>
  );
}

export function OperationsForm({ retentionDays, freeTries }: { retentionDays: number; freeTries: number }) {
  return (
    <Form action={saveOperationsAction} formKey={`${retentionDays}|${freeTries}`}>
      <TextField label="Backdrop retention (days)" name="retentionDays" inputMode="numeric" defaultValue={String(retentionDays)} hint="Free samples and drafts older than this are deleted by the job queue. 0 keeps everything. Backdrops that are bought, or waiting for payment, are never deleted." />
      <TextField label="Free tries per day" name="freeTries" inputMode="numeric" defaultValue={String(freeTries)} hint="Free samples a person can make in a day when their plan sets no number." />
    </Form>
  );
}

export function ModulesForm({ tenantId, rows, title, subtitle }: Head & { tenantId: string; rows: { key: string; name: string; enabled: boolean }[] }) {
  return (
    <Form action={saveModulesAction} formKey={JSON.stringify(rows)} title={title} subtitle={subtitle}>
      <input type="hidden" name="tenantId" value={tenantId} />
      {rows.map((r) => <SwitchRow key={r.key}><ToggleSwitch label={r.name} name={r.key} defaultChecked={r.enabled} /></SwitchRow>)}
    </Form>
  );
}

export function AddWebhookForm({ events }: { events: [string, string][] }) {
  const [state, run, pending] = useActionState<OpsState, FormData>(addWebhookAction, undefined);
  return (
    <form action={run}>
      <FormCard button="Add endpoint" pending={pending} messages={<Messages state={state} savedText="Endpoint added." />}>
        <TextField label="Endpoint URL" name="url" type="url" wide defaultValue="" placeholder="https://example.com/hooks/waalloow" />
        <fieldset className="space-y-3 md:col-span-2">
          <legend className={LEGEND}>Events</legend>
          {events.map(([k, label]) => <ToggleSwitch key={k} label={label} name="events" value={k} defaultChecked />)}
        </fieldset>
        {state?.secret ? <ShownOnce label="Signing secret" value={state.secret} /> : null}
      </FormCard>
    </form>
  );
}

export function RowForm({ action, fields, label, danger = false }: { action: Action; fields: Record<string, string>; label: string; danger?: boolean }) {
  const [state, run, pending] = useActionState<OpsState, FormData>(action, undefined);
  return (
    <form action={run} className="inline">
      {Object.entries(fields).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
      <button type="submit" disabled={pending} className={danger ? "text-[0.8125rem] text-danger-ink underline" : "text-[0.8125rem] underline"}>{label}</button>
      {state?.error ? <span role="alert" className="ms-2 text-xs text-danger-ink">{state.error}</span> : null}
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
    <form action={run}>
      <FormCard button="Create key" pending={pending} messages={<Messages state={state} savedText="Key created." />}>
        <TextField label="Key name" name="name" wide defaultValue="" placeholder="Zapier" />
        <fieldset className="space-y-3 md:col-span-2">
          <legend className={LEGEND}>What the key may do</legend>
          {scopes.map(([k, label]) => <ToggleSwitch key={k} label={label} name="scopes" value={k} defaultChecked />)}
        </fieldset>
        {state?.secret ? <ShownOnce label="Your new key" value={state.secret} /> : null}
      </FormCard>
    </form>
  );
}

export function RunNowForm() {
  const [state, run, pending] = useActionState<OpsState, FormData>(runJobsNowAction, undefined);
  return (
    <form action={run} className="flex items-center gap-3">
      <button type="submit" disabled={pending} className={secondary}>Run now</button>
      {state?.error ? <span role="alert" className="text-[0.8125rem] text-danger-ink">{state.error}</span> : null}
      {state?.saved ? <span role="status" className="text-[0.8125rem] text-success-ink">Done.</span> : null}
    </form>
  );
}

const field = (label: string, name: string, opts: { defaultValue?: string; placeholder?: string; hint?: string; type?: string } = {}) => (
  <TextField key={name} label={label} name={name} type={opts.type ?? "text"} defaultValue={opts.defaultValue ?? ""} placeholder={opts.placeholder} hint={opts.hint} />
);

const SECTION = "pt-2 text-base font-medium text-ink md:col-span-2";

export function CreateTenantForm({ types }: { types: [string, string][] }) {
  const [state, run, pending] = useActionState<OpsState, FormData>(createTenantAction, undefined);
  return (
    <form action={run}>
      <FormCard button="Create tenant" pending={pending} messages={<Messages state={state} />}>
        {field("Tenant name", "name")}
        <SelectField label="Type" name="type" defaultValue="white_label" options={types.map(([value, label]) => ({ value, label }))} />
        {field("Contact email", "contactEmail", { type: "email" })}
        {field("Country", "country", { placeholder: "TH", hint: "Two letters." })}
        {field("Currency", "currency", { placeholder: "USD", hint: "Three letters." })}
        {field("Time zone", "timezone", { placeholder: "Asia/Bangkok" })}
        {field("Language", "language", { placeholder: "en" })}
        {field("Domain", "domain", { placeholder: "shop.example.com", hint: "Optional. Not verified until DNS is checked." })}
        <h3 className={SECTION}>Contract</h3>
        {field("Contract start", "startsAt", { placeholder: "2026-12-31", hint: "A date, year-month-day." })}
        {field("Contract term (months)", "termMonths")}
        <TextAreaField label="Notes" name="notes" defaultValue="" rows={3} maxLength={2000} />
        <TextField label="First admin email" name="firstAdminEmail" type="email" wide defaultValue="" hint="If this person already has an account they become the tenant owner now. Otherwise the address is kept on the tenant for later." />
      </FormCard>
    </form>
  );
}

export function ContractForm({ tenantId, startsAt, termMonths, renewsAt, notes, limits }: { tenantId: string; startsAt: string; termMonths: string; renewsAt: string; notes: string; limits: string }) {
  return (
    <Form action={saveContractAction} formKey={[startsAt, termMonths, renewsAt, notes, limits].join("|")}>
      <input type="hidden" name="tenantId" value={tenantId} />
      {field("Contract start", "startsAt", { defaultValue: startsAt, placeholder: "2026-12-31" })}
      {field("Contract term (months)", "termMonths", { defaultValue: termMonths })}
      {field("Renewal date", "renewsAt", { defaultValue: renewsAt, placeholder: "2027-12-31", hint: "Blank works it out from the start and term." })}
      <TextAreaField label="Custom limits" name="limits" defaultValue={limits} rows={4} maxLength={4000} hint="One per line, like team.seats = 50 or bs.samples_per_day = unlimited. They replace the plan's limit for this tenant." />
      <TextAreaField label="Notes" name="notes" defaultValue={notes} rows={4} maxLength={2000} />
    </Form>
  );
}

export function IssueInvoiceForm({ tenantId, currency }: { tenantId: string; currency: string }) {
  return (
    <Form action={issueTenantInvoiceAction} formKey={tenantId} button="Issue invoice" savedText="Invoice issued.">
      <input type="hidden" name="tenantId" value={tenantId} />
      <TextField label="What it is for" name="description" wide defaultValue="" hint="Shown on the invoice, up to 300 characters." />
      {field("Amount", "amount", { placeholder: "1200.00" })}
      {field("Currency", "currency", { defaultValue: currency, hint: "A three-letter code such as USD." })}
      {field("Due date", "dueAt", { placeholder: "2027-01-31", hint: "Blank means no due date." })}
    </Form>
  );
}

/** Mark paid (with a note such as the bank transfer reference) or void, on one issued invoice. */
export function InvoiceActions({ tenantId, invoiceId }: { tenantId: string; invoiceId: string }) {
  const [paidState, markPaid, paidPending] = useActionState<OpsState, FormData>(markTenantInvoicePaidAction, undefined);
  const [voidState, voidIt, voidPending] = useActionState<OpsState, FormData>(voidTenantInvoiceAction, undefined);
  const error = paidState?.error ?? voidState?.error;
  return (
    <div className="space-y-1">
      <div className="flex flex-wrap items-center gap-2">
        <form action={markPaid} className="flex items-center gap-2">
          <input type="hidden" name="tenantId" value={tenantId} />
          <input type="hidden" name="invoiceId" value={invoiceId} />
          <input name="note" aria-label="Payment note" placeholder="Bank reference" maxLength={200} className="h-8 w-40 rounded-md border border-line bg-card px-2 text-[0.8125rem] text-ink" />
          <button type="submit" disabled={paidPending} className={secondary}>Mark paid</button>
        </form>
        <form action={voidIt}>
          <input type="hidden" name="tenantId" value={tenantId} />
          <input type="hidden" name="invoiceId" value={invoiceId} />
          <button type="submit" disabled={voidPending} className={secondary}>Void</button>
        </form>
      </div>
      {error ? <p role="alert" className="text-[0.8125rem] text-danger-ink">{error}</p> : null}
    </div>
  );
}

export function StaffTwoFactorForm({ required }: { required: boolean }) {
  return (
    <Form action={saveStaffTwoFactorAction} formKey={String(required)} title="Staff sign-in" subtitle="When this is on, editor, support and finance staff must set up two-factor sign-in before they can open an admin page.">
      <SwitchRow><ToggleSwitch label="Require two-factor for staff" name="required" defaultChecked={required} /></SwitchRow>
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
      {state?.error ? <span role="alert" className="text-[0.8125rem] text-danger-ink">{state.error}</span> : null}
    </form>
  );
}
