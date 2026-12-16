"use client";
import { useActionState } from "react";
import { saveCreditCostsAction, type CreditCostState } from "@/core/payments/credit-cost-actions";
import { buttonClass, inputClass } from "./auth-form-styles";
import { ToggleSwitch } from "./toggle-switch";

/** `vendor` is the saved cost as the Master typed it; `note` is the margin line worked out on the server for the saved values. */
type Row = { key: string; module: string; label: string; cost: number; vendor: string; canSwitch: boolean; on: boolean; note: string; tone: "ok" | "warn" | "muted" };

const toneClass = { ok: "text-green-700", warn: "text-red-600", muted: "text-neutral-500" } as const;

export function CreditCostsForm({ rows, currency, margin }: { rows: Row[]; currency: string; margin: string }) {
  const [state, action, pending] = useActionState<CreditCostState, FormData>(saveCreditCostsAction, undefined);
  return (
    <form key={JSON.stringify([rows, margin])} action={action} className="max-w-3xl space-y-4">
      <label className="flex items-center justify-between gap-4 text-sm font-medium">
        <span>Target margin (%)</span>
        <input name="margin" inputMode="numeric" defaultValue={margin} className={`${inputClass} w-28`} />
      </label>
      <ul className="divide-y divide-neutral-100">
        {rows.map((r) => (
          <li key={r.key} className="space-y-2 py-3">
            <p className="text-sm font-medium">{r.module}: {r.label}</p>
            <div className="flex flex-wrap items-end gap-4">
              <label className="space-y-1 text-xs text-neutral-600">
                <span className="block">Credits</span>
                <input name={r.key} inputMode="numeric" defaultValue={String(r.cost)} className={`${inputClass} w-24`} />
              </label>
              <label className="space-y-1 text-xs text-neutral-600">
                <span className="block">What we pay per use ({currency})</span>
                <input name={`vendor:${r.key}`} inputMode="decimal" defaultValue={r.vendor} className={`${inputClass} w-36`} />
              </label>
              {r.canSwitch ? <ToggleSwitch label="On" name={`on:${r.key}`} defaultChecked={r.on} className="pb-2" /> : null}
            </div>
            <p className={`text-xs ${toneClass[r.tone]}`}>{r.note}</p>
          </li>
        ))}
      </ul>
      {state?.error ? <p role="alert" className="text-sm text-red-600">{state.error}</p> : null}
      {state?.saved ? <p role="status" className="text-sm text-green-700">Saved.</p> : null}
      <button type="submit" disabled={pending} className={`${buttonClass} w-auto`}>Save</button>
    </form>
  );
}
