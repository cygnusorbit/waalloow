"use client";
import { useActionState } from "react";
import { grantCreditsAction, type CreditState } from "@/core/payments/credit-actions";
import { TextField } from "./platform-settings-forms";
import { CustomerPicker } from "./ui/customer-picker";
import { FormCard, FormMessage } from "./ui/form-card";

export function GrantCreditsForm() {
  const [state, action, pending] = useActionState<CreditState, FormData>(grantCreditsAction, undefined);
  const messages = (
    <>
      {state?.error ? <FormMessage kind="error">{state.error}</FormMessage> : null}
      {state?.done ? <FormMessage kind="saved">{state.done}</FormMessage> : null}
    </>
  );
  return (
    <form action={action}>
      <FormCard bare button="Add credits" pending={pending} messages={messages}>
        <CustomerPicker />
        <TextField label="Credits" name="amount" type="number" min={1} required defaultValue="" />
        <TextField label="Note (optional)" name="note" maxLength={100} wide defaultValue="" />
      </FormCard>
    </form>
  );
}
