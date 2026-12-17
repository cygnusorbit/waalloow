"use client";
import { useActionState, useId, useState } from "react";
import { addRedirectAction, saveAppearanceDefaultsAction, saveLegalPagesAction, saveSeoAction, saveUiLabelsAction, uploadBrandAction, type SiteFormState } from "@/core/site/actions";
import type { Option } from "@/core/settings/options";
import type { ShellPrefs } from "@/core/shell/prefs";
import type { LegalKind } from "@/core/site/legal-pages";
import type { SeoSettings } from "@/core/site/seo";
import { MAX_LABEL, UI_LABEL_FIELDS, type UiLabels } from "@/core/site/ui-labels";
import { inputClass } from "./auth-form-styles";
import { Field, SelectField, SettingsForm, SwitchRow, TextAreaField } from "./platform-settings-forms";
import { buttonStyles } from "./ui/button";
import { Field as FormRow, FormActions, FormGrid } from "./ui/field";
import { ToggleSwitch } from "./toggle-switch";

const NOTE = "text-[0.8125rem] text-muted md:col-span-2";

export function LegalPagesForm({ pages }: { pages: { kind: LegalKind; title: string; text: string; custom: boolean }[] }) {
  return (
    <SettingsForm action={saveLegalPagesAction} formKey={JSON.stringify(pages)}>
      {pages.map((p) => (
        <TextAreaField key={p.kind} label={`${p.title} (${p.custom ? "your text" : "starter text"})`} name={p.kind} defaultValue={p.text} rows={12} maxLength={30000} mono />
      ))}
      <p className={NOTE}>Plain text; a blank line starts a new paragraph. Empty a box and save to go back to the starter text. Have a lawyer review the wording before launch.</p>
    </SettingsForm>
  );
}

export function SeoForm({ values }: { values: SeoSettings }) {
  return (
    <SettingsForm action={saveSeoAction} formKey={JSON.stringify(values)}>
      <Field label="Site title" name="title" defaultValue={values.title} hint="Shown in browser tabs and search results. Blank uses the business name." />
      <Field label="Share image address" name="imageUrl" defaultValue={values.imageUrl} placeholder="https://example.com/share.jpg" hint="Shown when the site is shared. Starts with https:// or /." />
      <TextAreaField label="Description" name="description" defaultValue={values.description} rows={3} maxLength={200} hint="Up to 200 characters, shown under the title in search results." />
      <SwitchRow><ToggleSwitch name="indexing" defaultChecked={values.indexing} label="Let search engines list this site" /></SwitchRow>
    </SettingsForm>
  );
}

/** One tab per group of words. Every tab stays in the page, so the one Save button keeps the words of all of them. */
export function UiLabelsForm({ values }: { values: UiLabels }) {
  const groups = [...new Set(UI_LABEL_FIELDS.map((f) => f.group))];
  const [active, setActive] = useState(groups[0]);
  const uid = useId();
  return (
    <SettingsForm action={saveUiLabelsAction} formKey={JSON.stringify(values)}>
      <div className="md:col-span-2">
        <div role="tablist" aria-label="Groups of words" className="mb-5 flex flex-wrap gap-2">
          {groups.map((g, i) => (
            <button
              key={g}
              type="button"
              role="tab"
              id={`${uid}-tab-${i}`}
              aria-selected={g === active}
              aria-controls={`${uid}-panel-${i}`}
              onClick={() => setActive(g)}
              className={`inline-flex h-9.5 items-center rounded-md px-5 text-[0.9375rem] font-medium transition-colors motion-reduce:transition-none ${g === active ? "bg-primary text-primary-fg shadow-[0_2px_6px_0_color-mix(in_srgb,var(--accent)_30%,transparent)]" : "text-muted hover:bg-primary/10 hover:text-primary"}`}
            >
              {g}
            </button>
          ))}
        </div>
        {groups.map((g, i) => (
          <div key={g} role="tabpanel" id={`${uid}-panel-${i}`} aria-labelledby={`${uid}-tab-${i}`} hidden={g !== active} className="overflow-x-auto">
            <table className="w-full text-start text-sm">
              <thead><tr><th>Where it shows</th><th>Default</th><th className="w-72">Your word</th></tr></thead>
              <tbody>
                {UI_LABEL_FIELDS.filter((f) => f.group === g).map((f) => (
                  <tr key={f.key} className="align-middle">
                    <td>
                      <span className="block text-ink">{f.label}</span>
                      {f.hint ? <span className="block text-[0.8125rem] text-muted">{f.hint}</span> : null}
                    </td>
                    <td className="whitespace-nowrap text-muted">{f.default}</td>
                    <td><input name={f.key} defaultValue={values[f.key]} placeholder={f.default} maxLength={MAX_LABEL} aria-label={f.label} autoComplete="off" className={inputClass} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ))}
      </div>
    </SettingsForm>
  );
}

const options = (pairs: [string, string][]): Option[] => pairs.map(([value, label]) => ({ value, label }));

/** The platform's look for everyone who has not chosen their own. The option words come from Menu & Labels. */
export function AppearanceDefaultsForm({ values, labels }: { values: ShellPrefs; labels: UiLabels }) {
  return (
    <SettingsForm action={saveAppearanceDefaultsAction} formKey={JSON.stringify(values)}>
      <SelectField label={labels.themeMode} name="mode" defaultValue={values.mode} options={options([["light", labels.modeLight], ["dark", labels.modeDark], ["system", labels.modeSystem]])} />
      <SelectField label={labels.skins} name="skin" defaultValue={values.skin} options={options([["default", labels.skinDefault], ["bordered", labels.skinBordered]])} />
      <SelectField label={labels.semiDark} name="semiDark" defaultValue={values.semiDark === null ? "auto" : values.semiDark ? "on" : "off"} options={options([["auto", "Follow the theme"], ["on", "On"], ["off", "Off"]])} />
      <SelectField label={labels.menuSetting} name="menu" defaultValue={values.menu} options={options([["expanded", labels.menuExpanded], ["collapsed", labels.menuCollapsed]])} />
      <SelectField label={labels.navbarType} name="navbar" defaultValue={values.navbar} options={options([["sticky", labels.navbarSticky], ["static", labels.navbarStatic], ["hidden", labels.navbarHidden]])} />
      <SelectField label={labels.contentSetting} name="content" defaultValue={values.content} options={options([["compact", labels.contentCompact], ["wide", labels.contentWide]])} />
      <SelectField label={labels.direction} name="dir" defaultValue={values.dir} options={options([["ltr", labels.dirLtr], ["rtl", labels.dirRtl]])} />
      <Field label={labels.primaryColour} name="primary" defaultValue={values.primary ?? ""} placeholder="#7367f0" hint="A colour like #7367f0. Empty keeps the colour of the theme." />
    </SettingsForm>
  );
}

export function RedirectForm() {
  const [state, action, pending] = useActionState<SiteFormState, FormData>(addRedirectAction, undefined);
  return (
    <form action={action} className="w-full">
      <FormGrid>
        <Field label="Old address" name="fromPath" defaultValue="" placeholder="/old-page" required />
        <Field label="New address" name="toUrl" defaultValue="" placeholder="/new-page or https://…" required />
        <SwitchRow><ToggleSwitch name="permanent" defaultChecked label="Permanent (tells search engines the page moved for good)" /></SwitchRow>
      </FormGrid>
      {state?.error ? <p role="alert" className="mt-4 text-[0.8125rem] text-danger-ink">{state.error}</p> : null}
      <FormActions>
        {state?.saved ? <p role="status" className="text-[0.8125rem] text-success-ink">Saved.</p> : null}
        <button type="submit" disabled={pending} className={buttonStyles("primary", "md", "ml-auto")}>Add redirect</button>
      </FormActions>
    </form>
  );
}

export const FILE_INPUT = "block w-full text-[0.9375rem] text-ink file:me-3 file:cursor-pointer file:rounded-md file:border-0 file:bg-primary/10 file:px-4 file:py-2 file:text-[0.9375rem] file:font-medium file:text-primary hover:file:bg-primary/20";

export function BrandUploadForm({ kind, label, accept }: { kind: "logo" | "favicon"; label: string; accept: string }) {
  const [state, action, pending] = useActionState<SiteFormState, FormData>(uploadBrandAction.bind(null, kind), undefined);
  const id = useId();
  return (
    <form action={action}>
      <div className="flex flex-wrap items-end gap-3">
        <div className="min-w-0 flex-1">
          <FormRow label={label} htmlFor={id}>
            <input id={id} name="file" type="file" accept={accept} required className={FILE_INPUT} />
          </FormRow>
        </div>
        <button type="submit" disabled={pending} className={buttonStyles("primary", "md")}>Upload</button>
      </div>
      {state?.error ? <p role="alert" className="mt-3 text-[0.8125rem] text-danger-ink">{state.error}</p> : null}
      {state?.saved ? <p role="status" className="mt-3 text-[0.8125rem] text-success-ink">Saved.</p> : null}
    </form>
  );
}
