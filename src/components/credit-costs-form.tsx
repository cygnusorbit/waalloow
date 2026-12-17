"use client";
import { useActionState } from "react";
import { saveCreditCostsAction, type CreditCostState } from "@/core/payments/credit-cost-actions";
import { inputClass } from "./auth-form-styles";
import { TextField } from "./platform-settings-forms";
import { FormCard, FormMessage } from "./ui/form-card";
import { ToggleSwitch } from "./toggle-switch";

/** `vendor` is the saved cost as the Master typed it; `note` is the margin line worked out on the server for the saved values. */
type Row = { key: string; module: string; label: string; cost: number; vendor: string; canSwitch: boolean; on: boolean; note: string; tone: "ok" | "warn" | "muted" };

const toneClass = { ok: "text-success-ink", warn: "text-danger-ink", muted: "text-muted" } as const;
const SMALL_LABEL = "block text-[0.8125rem] text-ink";

export function CreditCostsForm({ rows, currency, margin }: { rows: Row[]; currency: string; margin: string }) {
  const [state, action, pending] = useActionState<CreditCostState, FormData>(saveCreditCostsAction, undefined);
  const messages = (
    <>
      {state?.error ? <FormMessage kind="error">{state.error}</FormMessage> : null}
      {state?.saved ? <FormMessage kind="saved">Saved.</FormMessage> : null}
    </>
  );
  return (
    <form key={JSON.stringify([rows, margin])} action={action}>
      <FormCard bare pending={pending} messages={messages}>
        <TextField label="Target margin (%)" name="margin" inputMode="numeric" defaultValue={margin} />
        <ul className="divide-y divide-line md:col-span-2">
          {rows.map((r) => (
            <li key={r.key} className="space-y-2 py-3">
              <p className="text-[0.9375rem] text-ink">{r.module}: {r.label}</p>
              <div className="flex flex-wrap items-end gap-4">
                <label className="space-y-1">
                  <span className={SMALL_LABEL}>Credits</span>
                  <input name={r.key} inputMode="numeric" defaultValue={String(r.cost)} className={`${inputClass} w-24`} />
                </label>
                <label className="space-y-1">
                  <span className={SMALL_LABEL}>What we pay per use ({currency})</span>
                  <input name={`vendor:${r.key}`} inputMode="decimal" defaultValue={r.vendor} className={`${inputClass} w-36`} />
                </label>
                {r.canSwitch ? <ToggleSwitch label="On" name={`on:${r.key}`} defaultChecked={r.on} className="pb-2" /> : null}
              </div>
              <p className={`text-[0.8125rem] ${toneClass[r.tone]}`}>{r.note}</p>
            </li>
          ))}
        </ul>
      </FormCard>
    </form>
  );
}
