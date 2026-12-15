"use client";
import { useActionState } from "react";
import { grantCreditsAction, type CreditState } from "@/core/payments/credit-actions";
import { buttonClass, inputClass } from "./auth-form-styles";

export function GrantCreditsForm() {
  const [state, action, pending] = useActionState<CreditState, FormData>(grantCreditsAction, undefined);
  return (
    <form action={action} className="flex max-w-2xl flex-wrap items-end gap-3">
      <label className="text-sm font-medium">Customer email<input name="email" type="email" required className={`${inputClass} mt-1`} /></label>
      <label className="text-sm font-medium">Credits<input name="amount" type="number" min={1} required className={`${inputClass} mt-1 w-28`} /></label>
      <label className="text-sm font-medium">Note (optional)<input name="note" maxLength={100} className={`${inputClass} mt-1`} /></label>
      <button type="submit" disabled={pending} className={`${buttonClass} w-auto`}>Add credits</button>
      {state?.error ? <p role="alert" className="w-full text-sm text-red-600">{state.error}</p> : null}
      {state?.done ? <p className="w-full text-sm text-green-700">{state.done}</p> : null}
    </form>
  );
}
