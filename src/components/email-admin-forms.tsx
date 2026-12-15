"use client";
import { useActionState } from "react";
import {
  addSuppressionAction, checkDomainAction, previewTemplateAction, removeSuppressionAction, resetTemplateAction, saveTemplateAction,
  type DomainCheckState, type EmailAdminState,
} from "@/core/email/stage3-actions";
import { buttonClass, inputClass } from "./auth-form-styles";

const secondary = "rounded border border-neutral-300 px-3 py-2 text-sm hover:bg-neutral-100";

export function TemplateEditor({ kind, label, when, placeholders, subject, text, custom }: { kind: string; label: string; when: string; placeholders: Record<string, string>; subject: string; text: string; custom: boolean }) {
  const [saveState, save, saving] = useActionState<EmailAdminState, FormData>(saveTemplateAction, undefined);
  const [previewState, preview, previewing] = useActionState<EmailAdminState, FormData>(previewTemplateAction, undefined);
  const [resetState, reset, resetting] = useActionState<EmailAdminState, FormData>(resetTemplateAction, undefined);
  const error = saveState?.error ?? previewState?.error ?? resetState?.error;
  return (
    <section className="max-w-2xl space-y-3 rounded border border-neutral-200 p-4">
      <div>
        <h2 className="font-medium">{label}{custom ? <span className="ml-2 text-xs font-normal text-neutral-500">Your wording</span> : <span className="ml-2 text-xs font-normal text-neutral-500">Default wording</span>}</h2>
        <p className="text-sm text-neutral-600">{when}</p>
      </div>
      <form key={`${subject}|${text}`} action={save} className="space-y-3">
        <input type="hidden" name="kind" value={kind} />
        <label className="block text-sm font-medium">Subject<input name="subject" defaultValue={subject} maxLength={150} className={`${inputClass} mt-1`} /></label>
        <label className="block text-sm font-medium">Message<textarea name="text" defaultValue={text} rows={8} maxLength={5000} className={`${inputClass} mt-1 font-mono`} /></label>
        <p className="text-xs text-neutral-600">You can use: {Object.entries(placeholders).map(([k, v]) => `{{${k}}} (${v})`).join(", ")}.</p>
        {error ? <p role="alert" className="text-sm text-red-600">{error}</p> : null}
        {saveState?.saved ? <p role="status" className="text-sm text-green-700">Saved.</p> : null}
        {resetState?.saved ? <p role="status" className="text-sm text-green-700">Back to the default wording.</p> : null}
        <div className="flex flex-wrap gap-2">
          <button type="submit" disabled={saving} className={`${buttonClass} w-auto`}>Save</button>
          <button type="submit" formAction={preview} disabled={previewing} className={secondary}>Preview</button>
        </div>
      </form>
      {custom ? (
        <form action={reset}>
          <input type="hidden" name="kind" value={kind} />
          <button type="submit" disabled={resetting} className={secondary}>Reset to default</button>
        </form>
      ) : null}
      {previewState?.preview ? (
        <div className="rounded bg-neutral-50 p-3 text-sm" aria-live="polite">
          <p className="font-medium">{previewState.preview.subject}</p>
          <pre className="mt-2 whitespace-pre-wrap font-sans">{previewState.preview.text}</pre>
          <p className="mt-2 text-xs text-neutral-500">Sample values. Nothing was sent.</p>
        </div>
      ) : null}
    </section>
  );
}

export function AddSuppressionForm() {
  const [state, run, pending] = useActionState<EmailAdminState, FormData>(addSuppressionAction, undefined);
  return (
    <form key={state?.saved ? "saved" : "form"} action={run} className="flex max-w-2xl flex-wrap items-end gap-2">
      <label className="block text-sm font-medium">Email address<input name="email" type="email" required className={`${inputClass} mt-1`} /></label>
      <label className="block text-sm font-medium">Note (optional)<input name="note" maxLength={191} className={`${inputClass} mt-1`} /></label>
      <button type="submit" disabled={pending} className={`${buttonClass} w-auto`}>Add address</button>
      {state?.error ? <p role="alert" className="w-full text-sm text-red-600">{state.error}</p> : null}
    </form>
  );
}

export function RemoveSuppressionForm({ id }: { id: string }) {
  const [state, run, pending] = useActionState<EmailAdminState, FormData>(removeSuppressionAction, undefined);
  return (
    <form action={run}>
      <input type="hidden" name="id" value={id} />
      <button type="submit" disabled={pending} className="text-sm text-red-600 underline">Remove</button>
      {state?.error ? <span role="alert" className="ml-2 text-xs text-red-600">{state.error}</span> : null}
    </form>
  );
}

const STATUS_STYLE: Record<string, string> = { ok: "text-green-700", warn: "text-amber-700", missing: "text-red-600", error: "text-red-600", skipped: "text-neutral-600" };
const STATUS_WORD: Record<string, string> = { ok: "OK", warn: "Check", missing: "Missing", error: "Error", skipped: "Not checked" };

export function DomainCheckForm({ domain }: { domain: string }) {
  const [state, run, pending] = useActionState<DomainCheckState, FormData>(checkDomainAction, undefined);
  const r = state?.result;
  return (
    <div className="max-w-xl space-y-3">
      <form action={run} className="space-y-3">
        <label className="block text-sm font-medium">Domain<input name="domain" defaultValue={domain} placeholder="example.com" autoComplete="off" className={`${inputClass} mt-1`} /></label>
        <label className="block text-sm font-medium">DKIM selector (optional)<input name="selector" placeholder="google" autoComplete="off" className={`${inputClass} mt-1`} /></label>
        <button type="submit" disabled={pending} className={`${buttonClass} w-auto`}>Check domain</button>
      </form>
      {state?.error ? <p role="alert" className="text-sm text-red-600">{state.error}</p> : null}
      {r ? (
        <ul className="space-y-2 text-sm" aria-live="polite">
          {([["SPF", r.spf], ["DKIM", r.dkim], ["DMARC", r.dmarc]] as const).map(([name, c]) => (
            <li key={name}><span className="font-medium">{name}: </span><span className={STATUS_STYLE[c.status]}>{STATUS_WORD[c.status]}</span> <span className="text-neutral-700">{c.summary}</span></li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
