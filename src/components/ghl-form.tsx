"use client";
import { useActionState } from "react";
import { saveGhlAction, type GhlState } from "@/core/ghl/actions";
import { SwitchRow, TextField } from "./platform-settings-forms";
import { FormCard, FormMessage } from "./ui/form-card";
import { FormGrid } from "./ui/field";
import { ToggleSwitch } from "./toggle-switch";

type Values = { enabled: boolean; hasToken: boolean; locationId: string; tags: string; redirectUrl: string; pipelineId?: string; signupStageId?: string; purchaseStageId?: string; fieldPlan?: string; fieldCredits?: string; useGlobal?: boolean };

export function GhlForm({ scope, values }: { scope: string; values: Values }) {
  const [state, action, pending] = useActionState<GhlState, FormData>(saveGhlAction.bind(null, scope), undefined);
  const isModule = scope !== "global";
  const messages = (
    <>
      {state?.error ? <FormMessage kind="error">{state.error}</FormMessage> : null}
      {state?.saved ? <FormMessage kind="saved">Saved.</FormMessage> : null}
      {state?.test ? <FormMessage kind={state.test.ok ? "saved" : "error"}>{state.test.message}</FormMessage> : null}
    </>
  );
  return (
    <form action={action}>
      <FormCard bare pending={pending} messages={messages}>
        {isModule ? <SwitchRow><ToggleSwitch name="useGlobal" defaultChecked={values.useGlobal ?? true} label="Use the global GoHighLevel settings" /></SwitchRow> : null}
        <SwitchRow><ToggleSwitch name="enabled" defaultChecked={values.enabled} label="Send new opt-in contacts to GoHighLevel" /></SwitchRow>
        <TextField label="Private integration token" name="token" type="password" defaultValue="" placeholder={values.hasToken ? "Saved. Leave blank to keep." : "pit-…"} />
        <TextField label="Location ID" name="locationId" defaultValue={values.locationId} />
        <TextField label="Tags (comma separated)" name="tags" defaultValue={values.tags} />
        <TextField label="Funnel link after sign-up (optional, https)" name="redirectUrl" defaultValue={values.redirectUrl} />
        <fieldset className="md:col-span-2">
          <legend className="mb-3 text-base font-medium text-ink">Opportunities and custom fields (optional)</legend>
          <FormGrid>
            <TextField label="Pipeline ID" name="pipelineId" defaultValue={values.pipelineId ?? ""} />
            <TextField label="Stage ID for new sign-ups" name="signupStageId" defaultValue={values.signupStageId ?? ""} />
            <TextField label="Stage ID for purchases" name="purchaseStageId" defaultValue={values.purchaseStageId ?? ""} />
            <TextField label="Custom field key for the plan" name="fieldPlan" defaultValue={values.fieldPlan ?? ""} placeholder="e.g. waalloow_plan" />
            <TextField label="Custom field key for the credit balance" name="fieldCredits" defaultValue={values.fieldCredits ?? ""} placeholder="e.g. waalloow_credits" />
          </FormGrid>
        </fieldset>
        {!isModule ? <SwitchRow><ToggleSwitch name="test" value="1" label="Test the connection after saving" /></SwitchRow> : null}
      </FormCard>
    </form>
  );
}
