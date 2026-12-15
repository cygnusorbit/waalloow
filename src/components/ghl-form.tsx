"use client";
import { useActionState } from "react";
import { saveGhlAction, type GhlState } from "@/core/ghl/actions";
import { buttonClass, inputClass } from "./auth-form-styles";
import { ToggleSwitch } from "./toggle-switch";

type Values = { enabled: boolean; hasToken: boolean; locationId: string; tags: string; redirectUrl: string; pipelineId?: string; signupStageId?: string; purchaseStageId?: string; fieldPlan?: string; fieldCredits?: string; useGlobal?: boolean };

export function GhlForm({ scope, values }: { scope: string; values: Values }) {
  const [state, action, pending] = useActionState<GhlState, FormData>(saveGhlAction.bind(null, scope), undefined);
  const isModule = scope !== "global";
  return (
    <form action={action} className="max-w-xl space-y-4">
      {isModule ? <ToggleSwitch name="useGlobal" defaultChecked={values.useGlobal ?? true} label="Use the global GoHighLevel settings" /> : null}
      <ToggleSwitch name="enabled" defaultChecked={values.enabled} label="Send new opt-in contacts to GoHighLevel" />
      <label className="block text-sm font-medium">Private integration token<input name="token" type="password" autoComplete="off" placeholder={values.hasToken ? "Saved. Leave blank to keep." : "pit-…"} className={`${inputClass} mt-1`} /></label>
      <label className="block text-sm font-medium">Location ID<input name="locationId" defaultValue={values.locationId} className={`${inputClass} mt-1`} /></label>
      <label className="block text-sm font-medium">Tags (comma separated)<input name="tags" defaultValue={values.tags} className={`${inputClass} mt-1`} /></label>
      <label className="block text-sm font-medium">Funnel link after sign-up (optional, https)<input name="redirectUrl" defaultValue={values.redirectUrl} className={`${inputClass} mt-1`} /></label>
      <fieldset className="space-y-3 rounded-lg border border-neutral-200 p-3">
        <legend className="px-1 text-sm font-medium">Opportunities and custom fields (optional)</legend>
        <label className="block text-sm">Pipeline ID<input name="pipelineId" defaultValue={values.pipelineId ?? ""} className={`${inputClass} mt-1`} /></label>
        <label className="block text-sm">Stage ID for new sign-ups<input name="signupStageId" defaultValue={values.signupStageId ?? ""} className={`${inputClass} mt-1`} /></label>
        <label className="block text-sm">Stage ID for purchases<input name="purchaseStageId" defaultValue={values.purchaseStageId ?? ""} className={`${inputClass} mt-1`} /></label>
        <label className="block text-sm">Custom field key for the plan<input name="fieldPlan" defaultValue={values.fieldPlan ?? ""} placeholder="e.g. waalloow_plan" className={`${inputClass} mt-1`} /></label>
        <label className="block text-sm">Custom field key for the credit balance<input name="fieldCredits" defaultValue={values.fieldCredits ?? ""} placeholder="e.g. waalloow_credits" className={`${inputClass} mt-1`} /></label>
      </fieldset>
      {!isModule ? <ToggleSwitch name="test" value="1" label="Test the connection after saving" /> : null}
      {state?.error ? <p role="alert" className="text-sm text-red-600">{state.error}</p> : null}
      {state?.saved ? <p className="text-sm text-green-700">Saved.</p> : null}
      {state?.test ? <p className={`text-sm ${state.test.ok ? "text-green-700" : "text-red-600"}`}>{state.test.message}</p> : null}
      <button type="submit" disabled={pending} className={`${buttonClass} w-auto`}>Save</button>
    </form>
  );
}
