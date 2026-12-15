"use client";
import { useActionState } from "react";
import { saveCreditPacksAction, type CreditState } from "@/core/payments/credit-actions";
import { buttonClass, inputClass } from "./auth-form-styles";

export function CreditPacksForm({ currency, bundles, manualInstructions }: { currency: string; bundles: string; manualInstructions: string }) {
  const [state, action, pending] = useActionState<CreditState, FormData>(saveCreditPacksAction, undefined);
  return (
    <form action={action} className="max-w-2xl space-y-3">
      <label className="block text-sm font-medium">Currency<input name="currency" defaultValue={currency} maxLength={3} className={`${inputClass} mt-1 w-28`} /></label>
      <label className="block text-sm font-medium">
        Credit packs (one per line: name, credits, price)
        <textarea name="bundles" defaultValue={bundles} rows={5} className={`${inputClass} mt-1 font-mono`} />
      </label>
      <label className="block text-sm font-medium">
        Payment instructions (shown when paying by bank transfer)
        <textarea name="manualInstructions" defaultValue={manualInstructions} rows={3} className={`${inputClass} mt-1`} />
      </label>
      <button type="submit" disabled={pending} className={`${buttonClass} w-auto`}>Save credit packs</button>
      {state?.error ? <p role="alert" className="text-sm text-red-600">{state.error}</p> : null}
      {state?.done ? <p className="text-sm text-green-700">{state.done}</p> : null}
    </form>
  );
}
