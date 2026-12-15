"use client";
import { useActionState } from "react";
import { addRedirectAction, saveLegalPagesAction, saveSeoAction, uploadBrandAction, type SiteFormState } from "@/core/site/actions";
import type { LegalKind } from "@/core/site/legal-pages";
import type { SeoSettings } from "@/core/site/seo";
import { buttonClass, inputClass } from "./auth-form-styles";
import { Field, SettingsForm } from "./platform-settings-forms";
import { ToggleSwitch } from "./toggle-switch";

export function LegalPagesForm({ pages }: { pages: { kind: LegalKind; title: string; text: string; custom: boolean }[] }) {
  return (
    <SettingsForm action={saveLegalPagesAction} formKey={JSON.stringify(pages)}>
      {pages.map((p) => (
        <label key={p.kind} className="block text-sm font-medium">
          {p.title} <span className="font-normal text-neutral-600">({p.custom ? "your text" : "starter text"})</span>
          <textarea name={p.kind} defaultValue={p.text} rows={12} maxLength={30000} className={`${inputClass} mt-1 font-mono text-xs`} />
        </label>
      ))}
      <p className="text-sm text-neutral-600">Plain text; a blank line starts a new paragraph. Empty a box and save to go back to the starter text. Have a lawyer review the wording before launch.</p>
    </SettingsForm>
  );
}

export function SeoForm({ values }: { values: SeoSettings }) {
  return (
    <SettingsForm action={saveSeoAction} formKey={JSON.stringify(values)}>
      <Field label="Site title" name="title" defaultValue={values.title} hint="Shown in browser tabs and search results. Blank uses the business name." />
      <label className="block text-sm font-medium">Description
        <textarea name="description" defaultValue={values.description} rows={3} maxLength={200} className={`${inputClass} mt-1`} />
        <span className="mt-1 block text-xs font-normal text-neutral-600">Up to 200 characters, shown under the title in search results.</span>
      </label>
      <Field label="Share image address" name="imageUrl" defaultValue={values.imageUrl} placeholder="https://example.com/share.jpg" hint="Shown when the site is shared. Starts with https:// or /." />
      <ToggleSwitch name="indexing" defaultChecked={values.indexing} label="Let search engines list this site" />
    </SettingsForm>
  );
}

export function RedirectForm() {
  const [state, action, pending] = useActionState<SiteFormState, FormData>(addRedirectAction, undefined);
  return (
    <form action={action} className="grid max-w-xl gap-3 sm:grid-cols-2">
      <label className="text-sm font-medium">Old address<input name="fromPath" required placeholder="/old-page" autoComplete="off" className={`${inputClass} mt-1`} /></label>
      <label className="text-sm font-medium">New address<input name="toUrl" required placeholder="/new-page or https://…" autoComplete="off" className={`${inputClass} mt-1`} /></label>
      <div className="sm:col-span-2"><ToggleSwitch name="permanent" defaultChecked label="Permanent (tells search engines the page moved for good)" /></div>
      <div className="sm:col-span-2">
        {state?.error ? <p role="alert" className="mb-2 text-sm text-red-600">{state.error}</p> : null}
        {state?.saved ? <p role="status" className="mb-2 text-sm text-green-700">Saved.</p> : null}
        <button type="submit" disabled={pending} className={`${buttonClass} w-auto`}>Add redirect</button>
      </div>
    </form>
  );
}

export function BrandUploadForm({ kind, label, accept }: { kind: "logo" | "favicon"; label: string; accept: string }) {
  const [state, action, pending] = useActionState<SiteFormState, FormData>(uploadBrandAction.bind(null, kind), undefined);
  return (
    <form action={action} className="max-w-xl space-y-2">
      <label className="block text-sm font-medium">{label}<input name="file" type="file" accept={accept} required className="mt-1 block text-sm" /></label>
      {state?.error ? <p role="alert" className="text-sm text-red-600">{state.error}</p> : null}
      {state?.saved ? <p role="status" className="text-sm text-green-700">Saved.</p> : null}
      <button type="submit" disabled={pending} className={`${buttonClass} w-auto`}>Upload</button>
    </form>
  );
}
