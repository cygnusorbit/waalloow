"use client";
import { useActionState } from "react";
import { createCouponAction, saveGraceDaysAction, type BillingState } from "@/core/billing/actions";
import type { RefundState } from "@/modules/backscreen/admin-actions";
import { buttonClass, inputClass } from "./auth-form-styles";
import { ToggleSwitch } from "./toggle-switch";

export function RefundForm({ action }: { action: (state: RefundState, form: FormData) => Promise<RefundState> }) {
  const [state, run, pending] = useActionState<RefundState, FormData>(action, undefined);
  return (
    <form action={run} className="space-y-2">
      <ToggleSwitch name="elsewhere" label="Already refunded in the payment provider" />
      <ToggleSwitch name="confirm" label="I understand a refund cannot be undone" />
      <button type="submit" disabled={pending} className="rounded border border-neutral-300 px-2 py-1 text-sm hover:bg-neutral-100">Refund order</button>
      {state?.error ? <p role="alert" className="text-sm text-red-600">{state.error}</p> : null}
      {state?.done ? <p role="status" className="text-sm text-green-700">{state.done}</p> : null}
    </form>
  );
}

export function CouponForm() {
  const [state, action, pending] = useActionState<BillingState, FormData>(createCouponAction, undefined);
  return (
    <form action={action} className="grid max-w-xl gap-3 sm:grid-cols-2">
      <label className="text-sm font-medium">Coupon code<input name="code" required maxLength={40} autoComplete="off" className={`${inputClass} mt-1`} /></label>
      <label className="text-sm font-medium">Type
        <select name="kind" defaultValue="percent" className={`${inputClass} mt-1`}><option value="percent">Percent off</option><option value="fixed">Fixed amount off</option></select>
      </label>
      <label className="text-sm font-medium">Value (percent, or an amount such as 5.00)<input name="value" required inputMode="decimal" className={`${inputClass} mt-1`} /></label>
      <label className="text-sm font-medium">Currency (fixed amount only)<input name="currency" maxLength={3} placeholder="USD" className={`${inputClass} mt-1`} /></label>
      <label className="text-sm font-medium">Uses allowed (empty for no limit)<input name="maxUses" inputMode="numeric" className={`${inputClass} mt-1`} /></label>
      <label className="text-sm font-medium">Last day (empty for none)<input name="expires" type="date" className={`${inputClass} mt-1`} /></label>
      <div className="sm:col-span-2">
        {state?.error ? <p role="alert" className="mb-2 text-sm text-red-600">{state.error}</p> : null}
        {state?.done ? <p role="status" className="mb-2 text-sm text-green-700">{state.done}</p> : null}
        <button type="submit" disabled={pending} className={`${buttonClass} w-auto`}>Add coupon</button>
      </div>
    </form>
  );
}

export function GraceForm({ graceDays }: { graceDays: number }) {
  const [state, action, pending] = useActionState<BillingState, FormData>(saveGraceDaysAction, undefined);
  return (
    <form key={graceDays} action={action} className="max-w-xl space-y-3">
      <label className="block text-sm font-medium">Grace period (days)<input name="graceDays" inputMode="numeric" defaultValue={String(graceDays)} className={`${inputClass} mt-1 w-28`} /></label>
      <p className="text-sm text-neutral-600">After a renewal payment fails, the customer keeps their plan for this many days and is emailed once. Then the plan stops. 0 stops it at once.</p>
      {state?.error ? <p role="alert" className="text-sm text-red-600">{state.error}</p> : null}
      {state?.done ? <p role="status" className="text-sm text-green-700">{state.done}</p> : null}
      <button type="submit" disabled={pending} className={`${buttonClass} w-auto`}>Save</button>
    </form>
  );
}
