"use client";
import { useActionState } from "react";
import { assignPlanAction, type SubState } from "@/core/subscriptions/actions";
import { buttonClass, inputClass } from "./auth-form-styles";

export function AssignPlanForm({ plans }: { plans: { id: string; name: string }[] }) {
  const [state, action, pending] = useActionState<SubState, FormData>(assignPlanAction, undefined);
  return (
    <form action={action} className="flex max-w-3xl flex-wrap items-end gap-3">
      <label className="text-sm font-medium">Customer email<input name="email" type="email" required className={`${inputClass} mt-1`} /></label>
      <label className="text-sm font-medium">Plan
        <select name="planId" className={`${inputClass} mt-1`}>{plans.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
      </label>
      <label className="text-sm font-medium">Ends on (optional)<input name="endDate" type="date" className={`${inputClass} mt-1`} /></label>
      <button type="submit" disabled={pending} className={`${buttonClass} w-auto`}>Put on plan</button>
      {state?.error ? <p role="alert" className="w-full text-sm text-red-600">{state.error}</p> : null}
      {state?.done ? <p className="w-full text-sm text-green-700">{state.done}</p> : null}
    </form>
  );
}
