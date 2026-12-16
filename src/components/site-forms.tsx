"use client";
import { useActionState } from "react";
import { addRedirectAction, saveAppearanceDefaultsAction, saveLegalPagesAction, saveSeoAction, saveUiLabelsAction, uploadBrandAction, type SiteFormState } from "@/core/site/actions";
import type { ShellPrefs } from "@/core/shell/prefs";
import type { LegalKind } from "@/core/site/legal-pages";
import type { SeoSettings } from "@/core/site/seo";
import { UI_LABEL_FIELDS, type UiLabels } from "@/core/site/ui-labels";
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

export function UiLabelsForm({ values }: { values: UiLabels }) {
  const groups = [...new Set(UI_LABEL_FIELDS.map((f) => f.group))];
  return (
    <SettingsForm action={saveUiLabelsAction} formKey={JSON.stringify(values)}>
      {groups.map((g) => (
        <fieldset key={g} className="space-y-4">
          <legend className="mb-3 text-base font-medium text-ink">{g}</legend>
          {UI_LABEL_FIELDS.filter((f) => f.group === g).map((f) => (
            <Field key={f.key} label={f.label} name={f.key} defaultValue={values[f.key]} placeholder={f.default} hint={[f.hint, `Default: ${f.default}.`, "Empty the box and save to use the default."].filter(Boolean).join(" ")} />
          ))}
        </fieldset>
      ))}
    </SettingsForm>
  );
}

function PickField({ label, name, value, options }: { label: string; name: string; value: string; options: [string, string][] }) {
  return (
    <label className="block text-sm font-medium">
      {label}
      <select name={name} defaultValue={value} className={`${inputClass} mt-1`}>
        {options.map(([v, text]) => <option key={v} value={v}>{text}</option>)}
      </select>
    </label>
  );
}

/** The platform's look for everyone who has not chosen their own. The option words come from the Interface labels. */
export function AppearanceDefaultsForm({ values, labels }: { values: ShellPrefs; labels: UiLabels }) {
  return (
    <SettingsForm action={saveAppearanceDefaultsAction} formKey={JSON.stringify(values)}>
      <PickField label={labels.themeMode} name="mode" value={values.mode} options={[["light", labels.modeLight], ["dark", labels.modeDark], ["system", labels.modeSystem]]} />
      <PickField label={labels.skins} name="skin" value={values.skin} options={[["default", labels.skinDefault], ["bordered", labels.skinBordered]]} />
      <PickField label={labels.semiDark} name="semiDark" value={values.semiDark === null ? "auto" : values.semiDark ? "on" : "off"} options={[["auto", "Follow the theme"], ["on", "On"], ["off", "Off"]]} />
      <PickField label={labels.menuSetting} name="menu" value={values.menu} options={[["expanded", labels.menuExpanded], ["collapsed", labels.menuCollapsed]]} />
      <PickField label={labels.navbarType} name="navbar" value={values.navbar} options={[["sticky", labels.navbarSticky], ["static", labels.navbarStatic], ["hidden", labels.navbarHidden]]} />
      <PickField label={labels.contentSetting} name="content" value={values.content} options={[["compact", labels.contentCompact], ["wide", labels.contentWide]]} />
      <PickField label={labels.direction} name="dir" value={values.dir} options={[["ltr", labels.dirLtr], ["rtl", labels.dirRtl]]} />
      <Field label={labels.primaryColour} name="primary" defaultValue={values.primary ?? ""} placeholder="#7367f0" hint="A colour like #7367f0. Empty keeps the colour of the theme." />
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
