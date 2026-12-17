"use client";
import { useActionState, useId, useState } from "react";
import { createCouponAction, saveGraceDaysAction, type BillingState } from "@/core/billing/actions";
import type { RefundState } from "@/modules/backscreen/admin-actions";
import { inputClass } from "./auth-form-styles";
import { TextField } from "./platform-settings-forms";
import { buttonStyles } from "./ui/button";
import { Field } from "./ui/field";
import { FormCard, FormMessage } from "./ui/form-card";
import { MoneyInput } from "./ui/money-input";
import { ToggleSwitch } from "./toggle-switch";

export function RefundForm({ action }: { action: (state: RefundState, form: FormData) => Promise<RefundState> }) {
  const [state, run, pending] = useActionState<RefundState, FormData>(action, undefined);
  return (
    <form action={run} className="space-y-2">
      <ToggleSwitch name="elsewhere" label="Already refunded in the payment provider" />
      <ToggleSwitch name="confirm" label="I understand a refund cannot be undone" />
      <button type="submit" disabled={pending} className={buttonStyles("secondary", "sm")}>Refund order</button>
      {state?.error ? <FormMessage kind="error">{state.error}</FormMessage> : null}
      {state?.done ? <FormMessage kind="saved">{state.done}</FormMessage> : null}
    </form>
  );
}

export function CouponForm({ symbol, currency }: { symbol: string; currency: string }) {
  const [state, action, pending] = useActionState<BillingState, FormData>(createCouponAction, undefined);
  const [kind, setKind] = useState("percent");
  const uid = useId();
  const messages = (
    <>
      {state?.error ? <FormMessage kind="error">{state.error}</FormMessage> : null}
      {state?.done ? <FormMessage kind="saved">{state.done}</FormMessage> : null}
    </>
  );
  return (
    <form action={action}>
      <FormCard button="Add coupon" pending={pending} messages={messages}>
        <TextField label="Coupon code" name="code" required maxLength={40} defaultValue="" />
        <Field label="Type" htmlFor={`${uid}-kind`}>
          <select id={`${uid}-kind`} name="kind" value={kind} onChange={(e) => setKind(e.target.value)} className={inputClass}>
            <option value="percent">Percent off</option>
            <option value="fixed">Fixed amount off</option>
          </select>
        </Field>
        <Field label="Value" htmlFor={`${uid}-value`} hint={kind === "percent" ? "A whole number from 1 to 100." : `An amount such as 5.00, in ${currency}.`}>
          <MoneyInput key={kind} id={`${uid}-value`} name="value" defaultValue="" symbol={kind === "percent" ? "%" : symbol} />
        </Field>
        <TextField label="Uses allowed (empty for no limit)" name="maxUses" inputMode="numeric" defaultValue="" />
        <TextField label="Last day (empty for none)" name="expires" type="date" defaultValue="" />
      </FormCard>
    </form>
  );
}

export function GraceForm({ graceDays }: { graceDays: number }) {
  const [state, action, pending] = useActionState<BillingState, FormData>(saveGraceDaysAction, undefined);
  const messages = (
    <>
      {state?.error ? <FormMessage kind="error">{state.error}</FormMessage> : null}
      {state?.done ? <FormMessage kind="saved">{state.done}</FormMessage> : null}
    </>
  );
  return (
    <form key={graceDays} action={action}>
      <FormCard title="Failed payments" pending={pending} messages={messages}>
        <TextField label="Grace period (days)" name="graceDays" inputMode="numeric" defaultValue={String(graceDays)} hint="After a renewal payment fails, the customer keeps their plan for this many days and is emailed once. Then the plan stops. 0 stops it at once." />
      </FormCard>
    </form>
  );
}
