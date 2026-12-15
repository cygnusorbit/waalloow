"use client";
import { useActionState } from "react";
import { createPlanAction, movePlanAction, savePlanAction, type PlanState } from "@/core/plans/actions";
import { buttonClass, inputClass } from "./auth-form-styles";

export function CreatePlanForm() {
  const [state, action, pending] = useActionState<PlanState, FormData>(createPlanAction, undefined);
  return (
    <form action={action} className="flex max-w-xl flex-wrap items-end gap-3">
      <label className="text-sm font-medium">Key<input name="key" required placeholder="pro-plus" className={`${inputClass} mt-1`} /></label>
      <label className="text-sm font-medium">Name<input name="name" required placeholder="Pro Plus" className={`${inputClass} mt-1`} /></label>
      <button type="submit" disabled={pending} className={`${buttonClass} w-auto`}>Add plan</button>
      {state?.error ? <p role="alert" className="w-full text-sm text-red-600">{state.error}</p> : null}
    </form>
  );
}

export function PlanEditor({ id, name, status, entitlements, price, currency, interval }: { id: string; name: string; status: string; entitlements: string; price: string; currency: string; interval: string }) {
  const [state, action, pending] = useActionState<PlanState, FormData>(savePlanAction.bind(null, id), undefined);
  return (
    <form action={action} className="space-y-3 rounded-lg border border-neutral-200 p-4">
      <div className="flex flex-wrap items-end gap-3">
        <label className="text-sm font-medium">Name<input name="name" defaultValue={name} className={`${inputClass} mt-1`} /></label>
        <label className="text-sm font-medium">Status
          <select name="status" defaultValue={status} className={`${inputClass} mt-1`}>
            <option value="active">Active (sold)</option><option value="hidden">Hidden</option><option value="retired">Retired</option>
          </select>
        </label>
        <span className="ml-auto flex gap-1">
          <button type="button" aria-label={`Move ${name} up`} onClick={() => movePlanAction(id, -1)} className="rounded border border-neutral-300 px-2 hover:bg-neutral-100">↑</button>
          <button type="button" aria-label={`Move ${name} down`} onClick={() => movePlanAction(id, 1)} className="rounded border border-neutral-300 px-2 hover:bg-neutral-100">↓</button>
        </span>
      </div>
      <div className="flex flex-wrap items-end gap-3">
        <label className="text-sm font-medium">Price (0 = free)<input name="price" defaultValue={price} inputMode="decimal" className={`${inputClass} mt-1 w-32`} /></label>
        <label className="text-sm font-medium">Currency<input name="currency" defaultValue={currency} maxLength={3} className={`${inputClass} mt-1 w-24 uppercase`} /></label>
        <label className="text-sm font-medium">Billed
          <select name="interval" defaultValue={interval} className={`${inputClass} mt-1`}><option value="month">Monthly</option><option value="year">Yearly</option></select>
        </label>
      </div>
      <label className="block text-sm font-medium">What this plan unlocks (one per line, e.g. <code>backscreen</code> or <code>bs.samples_per_day=20</code>)
        <textarea name="entitlements" defaultValue={entitlements} rows={5} className={`${inputClass} mt-1 font-mono`} />
      </label>
      {state?.error ? <p role="alert" className="text-sm text-red-600">{state.error}</p> : null}
      {state?.saved ? <p className="text-sm text-green-700">Saved.</p> : null}
      <button type="submit" disabled={pending} className={`${buttonClass} w-auto`}>Save plan</button>
    </form>
  );
}
