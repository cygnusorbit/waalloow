"use client";
import { useActionState, type ReactNode } from "react";
import { saveCaptchaAction, saveGeneralAction, saveLegalAction, saveLimitsAction, type PlatformFormState } from "@/core/settings/actions";
import { CAPTCHA_LABELS, CAPTCHA_PROVIDERS, type CaptchaProvider } from "@/core/settings/captcha";
import type { Limits } from "@/core/settings/limits";
import type { GeneralSettings, LegalSettings } from "@/core/settings/platform-settings";
import { buttonClass, inputClass } from "./auth-form-styles";

type Action = (prev: PlatformFormState, form: FormData) => Promise<PlatformFormState>;

/** One saved form. A new key after a save remounts it, so every field shows what is now saved. */
export function SettingsForm({ action, formKey, children }: { action: Action; formKey: string; children: ReactNode }) {
  const [state, run, pending] = useActionState<PlatformFormState, FormData>(action, undefined);
  return (
    <form key={formKey} action={run} className="max-w-xl space-y-4">
      {children}
      {state?.error ? <p role="alert" className="text-sm text-red-600">{state.error}</p> : null}
      {state?.saved ? <p role="status" className="text-sm text-green-700">Saved.</p> : null}
      <button type="submit" disabled={pending} className={`${buttonClass} w-auto`}>Save</button>
    </form>
  );
}

export const Field = ({ label, name, defaultValue, placeholder, hint, type = "text" }: { label: string; name: string; defaultValue: string; placeholder?: string; hint?: string; type?: string }) => (
  <label className="block text-sm font-medium">
    {label}
    <input name={name} type={type} defaultValue={defaultValue} placeholder={placeholder} autoComplete="off" className={`${inputClass} mt-1`} />
    {hint ? <span className="mt-1 block text-xs font-normal text-neutral-600">{hint}</span> : null}
  </label>
);

export function GeneralForm({ values }: { values: GeneralSettings }) {
  return (
    <SettingsForm action={saveGeneralAction} formKey={JSON.stringify(values)}>
      <Field label="Business name" name="businessName" defaultValue={values.businessName} hint="Shown in the site header and footer. Blank uses the site name." />
      <Field label="Legal name" name="legalName" defaultValue={values.legalName} />
      <Field label="Contact email" name="contactEmail" type="email" defaultValue={values.contactEmail} hint="Shown as a Contact link in the site footer." />
      <Field label="Country" name="country" defaultValue={values.country} placeholder="TH" hint="Two letters." />
      <Field label="Region" name="region" defaultValue={values.region} />
      <Field label="Tax or VAT ID" name="taxId" defaultValue={values.taxId} />
      <Field label="Currency" name="currency" defaultValue={values.currency} placeholder="USD" hint="Three letters." />
      <Field label="Time zone" name="timezone" defaultValue={values.timezone} placeholder="Asia/Bangkok" />
      <Field label="Language" name="language" defaultValue={values.language} placeholder="en" />
      <label className="block text-sm font-medium">
        Prices and tax
        <select name="taxMode" defaultValue={values.taxMode} className={`${inputClass} mt-1`}>
          <option value="">Not set</option>
          <option value="inclusive">Prices include tax</option>
          <option value="exclusive">Prices exclude tax</option>
        </select>
      </label>
      <Field label="Invoice prefix" name="invoicePrefix" defaultValue={values.invoicePrefix} placeholder="WLW-" />
    </SettingsForm>
  );
}

export function LegalForm({ values }: { values: LegalSettings }) {
  return (
    <SettingsForm action={saveLegalAction} formKey={JSON.stringify(values)}>
      <label className="block text-sm font-medium">
        Marketing consent wording
        <textarea name="consentText" required maxLength={300} rows={3} defaultValue={values.consentText} className={`${inputClass} mt-1`} />
        <span className="mt-1 block text-xs font-normal text-neutral-600">Shown next to the unticked consent switch on the sign-up wizard and sign-up page, and saved with each consent.</span>
      </label>
      <Field label="Privacy policy address" name="privacyUrl" defaultValue={values.privacyUrl} placeholder="https://example.com/privacy" hint="Starts with https:// or /. Shown on the last wizard step when set." />
      <Field label="Terms address" name="termsUrl" defaultValue={values.termsUrl} placeholder="https://example.com/terms" hint="Starts with https:// or /." />
    </SettingsForm>
  );
}

export function LimitsForm({ values }: { values: Limits }) {
  const n = (label: string, name: keyof Limits) => (
    <label key={name} className="block text-sm font-medium">
      {label}
      <input name={name} inputMode="numeric" defaultValue={String(values[name])} autoComplete="off" className={`${inputClass} mt-1`} />
    </label>
  );
  return (
    <SettingsForm action={saveLimitsAction} formKey={JSON.stringify(values)}>
      {n("Sign-up emails per address, per hour", "signupPerEmailPerHour")}
      {n("Sign-up emails per IP address, per hour", "signupPerIpPerHour")}
      {n("Website scans per IP address, per minute", "scanPerIpPerMinute")}
      {n("Website scans per person, per minute", "scanPerUserPerMinute")}
    </SettingsForm>
  );
}

export function CaptchaForm({ provider, siteKey, hasSecret }: { provider: CaptchaProvider; siteKey: string; hasSecret: boolean }) {
  return (
    <SettingsForm action={saveCaptchaAction} formKey={[provider, siteKey, hasSecret].join("|")}>
      <label className="block text-sm font-medium">
        CAPTCHA provider
        <select name="provider" defaultValue={provider} className={`${inputClass} mt-1`}>
          {CAPTCHA_PROVIDERS.map((p) => <option key={p} value={p}>{CAPTCHA_LABELS[p]}</option>)}
        </select>
      </label>
      <Field label="Site key" name="siteKey" defaultValue={siteKey} />
      <label className="block text-sm font-medium">
        Secret key
        <input name="secretKey" type="password" autoComplete="new-password" placeholder={hasSecret ? "Saved. Leave blank to keep." : ""} className={`${inputClass} mt-1`} />
      </label>
    </SettingsForm>
  );
}
