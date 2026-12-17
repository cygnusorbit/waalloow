"use client";
import { useActionState, useId, type ReactNode } from "react";
import { saveCaptchaAction, saveGeneralAction, saveLegalAction, saveLimitsAction, type PlatformFormState } from "@/core/settings/actions";
import { CAPTCHA_LABELS, CAPTCHA_PROVIDERS, type CaptchaProvider } from "@/core/settings/captcha";
import type { Limits } from "@/core/settings/limits";
import { withCurrent, type Option } from "@/core/settings/options";
import type { GeneralSettings, LegalSettings } from "@/core/settings/platform-settings";
import type { MoneyFormat } from "@/core/plans/price";
import { inputClass } from "./auth-form-styles";
import { buttonStyles } from "./ui/button";
import { Card, CardBody, CardHeader } from "./ui/card";
import { Field as FormRow, FormActions, FormGrid } from "./ui/field";

type Action = (prev: PlatformFormState, form: FormData) => Promise<PlatformFormState>;

/**
 * One saved form. A new key after a save remounts it, so every field shows what is now saved.
 * The fields sit in a two-column grid and Save is at the right of the last row.
 * With a title the form is its own card; without one it goes inside a card the page already draws.
 */
export function SettingsForm({ action, formKey, children, title, subtitle }: { action: Action; formKey: string; children: ReactNode; title?: string; subtitle?: string }) {
  const [state, run, pending] = useActionState<PlatformFormState, FormData>(action, undefined);
  const body = (
    <>
      <FormGrid>{children}</FormGrid>
      {state?.error ? <p role="alert" className="mt-4 text-[0.8125rem] text-danger-ink">{state.error}</p> : null}
      <FormActions>
        {state?.saved ? <p role="status" className="text-[0.8125rem] text-success-ink">Saved.</p> : null}
        <button type="submit" disabled={pending} className={buttonStyles("primary", "md", "ml-auto")}>Save</button>
      </FormActions>
    </>
  );
  if (!title) return <form key={formKey} action={run}>{body}</form>;
  return (
    <form key={formKey} action={run}>
      <Card>
        <CardHeader title={title} subtitle={subtitle} />
        <CardBody className="pt-0">{body}</CardBody>
      </Card>
    </form>
  );
}

type RowProps = { label: string; name: string; hint?: string; wide?: boolean };

export function TextField({ label, name, defaultValue, value, onValue, hint, wide, type = "text", placeholder, inputMode, required, min, maxLength }: RowProps & { defaultValue: string; value?: string; onValue?: (v: string) => void; type?: string; placeholder?: string; inputMode?: "numeric" | "decimal"; required?: boolean; min?: number; maxLength?: number }) {
  const id = useId();
  return (
    <FormRow label={label} htmlFor={id} hint={hint} wide={wide}>
      <input id={id} name={name} type={type} {...(value === undefined ? { defaultValue } : { value })} onChange={onValue ? (e) => onValue(e.target.value) : undefined} placeholder={placeholder} inputMode={inputMode} required={required} min={min} maxLength={maxLength} autoComplete="off" className={inputClass} />
    </FormRow>
  );
}

/** The text field the older forms already import under this name. */
export { TextField as Field };

export function TextAreaField({ label, name, defaultValue, hint, wide = true, rows = 3, maxLength, required, mono }: RowProps & { defaultValue: string; rows?: number; maxLength?: number; required?: boolean; mono?: boolean }) {
  const id = useId();
  return (
    <FormRow label={label} htmlFor={id} hint={hint} wide={wide}>
      <textarea id={id} name={name} defaultValue={defaultValue} rows={rows} maxLength={maxLength} required={required} className={`${inputClass}${mono ? " font-mono text-xs" : ""}`} />
    </FormRow>
  );
}

export function SelectField({ label, name, defaultValue, options, hint, wide, emptyLabel }: RowProps & { defaultValue: string; options: Option[]; emptyLabel?: string }) {
  const id = useId();
  return (
    <FormRow label={label} htmlFor={id} hint={hint} wide={wide}>
      <select id={id} name={name} defaultValue={defaultValue} className={inputClass}>
        {emptyLabel ? <option value="">{emptyLabel}</option> : null}
        {withCurrent(options, defaultValue).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </FormRow>
  );
}

/** A slide switch on a row of its own, across both columns. */
export const SwitchRow = ({ children }: { children: ReactNode }) => <div className="md:col-span-2">{children}</div>;

export type GeneralOptions = { countries: Option[]; currencies: Option[]; timezones: Option[]; languages: Option[] };

const TAX_OPTIONS: Option[] = [
  { value: "inclusive", label: "Prices include tax" },
  { value: "exclusive", label: "Prices exclude tax" },
];

const SYMBOL_OPTIONS: Option[] = [
  { value: "symbol", label: "Symbol ($)" },
  { value: "code", label: "Code (USD)" },
];

const DECIMAL_OPTIONS: Option[] = [
  { value: "auto", label: "Automatic" },
  { value: "0", label: "0" },
  { value: "1", label: "1" },
  { value: "2", label: "2" },
  { value: "3", label: "3" },
];

export function GeneralForm({ values, money, options, subtitle }: { values: GeneralSettings; money: MoneyFormat; options: GeneralOptions; subtitle?: string }) {
  return (
    <SettingsForm action={saveGeneralAction} formKey={JSON.stringify({ values, money })} title="General" subtitle={subtitle}>
      <TextField label="Business name" name="businessName" defaultValue={values.businessName} hint="Shown in the site header and footer. Blank uses the site name." />
      <TextField label="Legal name" name="legalName" defaultValue={values.legalName} />
      <TextField label="Contact email" name="contactEmail" type="email" defaultValue={values.contactEmail} hint="Shown as a Contact link in the site footer." />
      <SelectField label="Country" name="country" defaultValue={values.country} options={options.countries} emptyLabel="Not set" />
      <TextField label="Region" name="region" defaultValue={values.region} />
      <TextField label="Tax or VAT ID" name="taxId" defaultValue={values.taxId} />
      <SelectField label="Currency" name="currency" defaultValue={values.currency} options={options.currencies} emptyLabel="Not set" hint="Used for every price on the site: plans, Single Payment plans and credit packs." />
      <SelectField label="Currency symbol" name="currencySymbol" defaultValue={money.symbol} options={SYMBOL_OPTIONS} hint="How a price looks, for example $4.99 or USD 4.99." />
      <SelectField label="Decimal places" name="decimalPlaces" defaultValue={money.decimals} options={DECIMAL_OPTIONS} hint="Changes how prices are shown only. Prices are still saved with the currency's own decimals." />
      <SelectField label="Time zone" name="timezone" defaultValue={values.timezone} options={options.timezones} emptyLabel="Not set" />
      <SelectField label="Language" name="language" defaultValue={values.language} options={options.languages} emptyLabel="Not set" />
      <SelectField label="Prices and tax" name="taxMode" defaultValue={values.taxMode} options={TAX_OPTIONS} emptyLabel="Not set" />
      <TextField label="Invoice prefix" name="invoicePrefix" defaultValue={values.invoicePrefix} hint="Put in front of invoice numbers, for example WLW-." />
    </SettingsForm>
  );
}

export function LegalForm({ values }: { values: LegalSettings }) {
  return (
    <SettingsForm action={saveLegalAction} formKey={JSON.stringify(values)} title="Legal and consent text">
      <TextAreaField label="Marketing consent wording" name="consentText" required maxLength={300} defaultValue={values.consentText} hint="Shown next to the unticked consent switch on the sign-up wizard and sign-up page, and saved with each consent." />
      <TextField label="Privacy policy address" name="privacyUrl" defaultValue={values.privacyUrl} placeholder="https://example.com/privacy" hint="Starts with https:// or /. Shown on the last wizard step when set." />
      <TextField label="Terms address" name="termsUrl" defaultValue={values.termsUrl} placeholder="https://example.com/terms" hint="Starts with https:// or /." />
    </SettingsForm>
  );
}

export function LimitsForm({ values }: { values: Limits }) {
  const n = (label: string, name: keyof Limits) => <TextField key={name} label={label} name={name} inputMode="numeric" defaultValue={String(values[name])} />;
  return (
    <SettingsForm action={saveLimitsAction} formKey={JSON.stringify(values)} title="Security" subtitle="Limits on sign-up emails and website scans. They count in the database, so they survive restarts.">
      {n("Sign-up emails per address, per hour", "signupPerEmailPerHour")}
      {n("Sign-up emails per IP address, per hour", "signupPerIpPerHour")}
      {n("Website scans per IP address, per minute", "scanPerIpPerMinute")}
      {n("Website scans per person, per minute", "scanPerUserPerMinute")}
    </SettingsForm>
  );
}

export function CaptchaForm({ provider, siteKey, hasSecret }: { provider: CaptchaProvider; siteKey: string; hasSecret: boolean }) {
  const secretId = useId();
  return (
    <SettingsForm action={saveCaptchaAction} formKey={[provider, siteKey, hasSecret].join("|")} title="CAPTCHA" subtitle="The keys are stored encrypted. CAPTCHA is not switched on yet: it will be checked at the sign-up email step once the final domain is chosen, because the keys are tied to the site address.">
      <SelectField label="CAPTCHA provider" name="provider" defaultValue={provider} options={CAPTCHA_PROVIDERS.map((p) => ({ value: p, label: CAPTCHA_LABELS[p] }))} />
      <TextField label="Site key" name="siteKey" defaultValue={siteKey} />
      <FormRow label="Secret key" htmlFor={secretId}>
        <input id={secretId} name="secretKey" type="password" autoComplete="new-password" placeholder={hasSecret ? "Saved. Leave blank to keep." : ""} className={inputClass} />
      </FormRow>
    </SettingsForm>
  );
}
