"use client";
import { useActionState } from "react";
import { saveCreditCostsAction, type CreditCostState } from "@/core/payments/credit-cost-actions";
import { buttonClass, inputClass } from "./auth-form-styles";

type Row = { key: string; module: string; label: string; cost: number };

export function CreditCostsForm({ rows }: { rows: Row[] }) {
  const [state, action, pending] = useActionState<CreditCostState, FormData>(saveCreditCostsAction, undefined);
  return (
    <form key={JSON.stringify(rows)} action={action} className="max-w-xl space-y-3">
      {rows.map((r) => (
        <label key={r.key} className="flex items-center justify-between gap-4 text-sm font-medium">
          <span>{r.module}: {r.label}</span>
          <input name={r.key} inputMode="numeric" defaultValue={String(r.cost)} className={`${inputClass} w-28`} />
        </label>
      ))}
      {state?.error ? <p role="alert" className="text-sm text-red-600">{state.error}</p> : null}
      {state?.saved ? <p role="status" className="text-sm text-green-700">Saved.</p> : null}
      <button type="submit" disabled={pending} className={`${buttonClass} w-auto`}>Save</button>
    </form>
  );
}
