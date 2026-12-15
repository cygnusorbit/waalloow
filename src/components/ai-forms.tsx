"use client";
import { saveAiSettingsAction } from "@/core/ai/actions";
import { inputClass } from "./auth-form-styles";
import { Field, SettingsForm } from "./platform-settings-forms";

export type AiFormValues = { provider: string; image: string; loop: string; assistant: string; monthlyBudget: string };

export function AiSettingsForm({ values, providers, serverProvider, currency }: { values: AiFormValues; providers: string[]; serverProvider: string; currency: string }) {
  return (
    <SettingsForm action={saveAiSettingsAction} formKey={JSON.stringify(values)}>
      <label className="block text-sm font-medium">
        Active provider
        <select name="provider" defaultValue={values.provider} className={`${inputClass} mt-1`}>
          <option value="">Server setting ({serverProvider})</option>
          {providers.map((p) => <option key={p} value={p}>{p}</option>)}
        </select>
        <span className="mt-1 block text-xs font-normal text-neutral-600">Used for backdrop images. Loop videos and the setup assistant follow the server settings. Real providers are added to the server first.</span>
      </label>
      <Field label={`Cost per backdrop image (${currency})`} name="image" defaultValue={values.image} placeholder="0.00" hint="What one generation costs you. Used for the monthly total and the budget." />
      <Field label={`Cost per loop video (${currency})`} name="loop" defaultValue={values.loop} placeholder="0.00" />
      <Field label={`Cost per assistant answer (${currency})`} name="assistant" defaultValue={values.assistant} placeholder="0.00" />
      <Field label={`Monthly budget (${currency})`} name="monthlyBudget" defaultValue={values.monthlyBudget} placeholder="No limit" hint="When this month's cost would pass it, new generations pause until next month and customers see a short notice. Empty means no limit." />
    </SettingsForm>
  );
}
