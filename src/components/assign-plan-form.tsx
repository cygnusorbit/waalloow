"use client";
import { useActionState } from "react";
import { assignPlanAction, type SubState } from "@/core/subscriptions/actions";
import { SelectField, TextField } from "./platform-settings-forms";
import { CustomerPicker } from "./ui/customer-picker";
import { FormCard, FormMessage } from "./ui/form-card";

export function AssignPlanForm({ plans }: { plans: { id: string; name: string }[] }) {
  const [state, action, pending] = useActionState<SubState, FormData>(assignPlanAction, undefined);
  const messages = (
    <>
      {state?.error ? <FormMessage kind="error">{state.error}</FormMessage> : null}
      {state?.done ? <FormMessage kind="saved">{state.done}</FormMessage> : null}
    </>
  );
  return (
    <form action={action}>
      <FormCard title="Put a customer on a plan" button="Put on plan" pending={pending} messages={messages}>
        <CustomerPicker />
        <SelectField label="Plan" name="planId" defaultValue={plans[0]?.id ?? ""} options={plans.map((p) => ({ value: p.id, label: p.name }))} />
        <TextField label="Ends on (optional)" name="endDate" type="date" defaultValue="" />
      </FormCard>
    </form>
  );
}
