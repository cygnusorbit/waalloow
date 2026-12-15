"use client";
import { useActionState } from "react";
import { saveStripeAction, type SettingsState } from "@/core/payments/actions";
import { buttonClass, inputClass } from "./auth-form-styles";

export function StripeForm({ enabled, hasKeys, webhookUrl }: { enabled: boolean; hasKeys: boolean; webhookUrl: string }) {
  const [state, action, pending] = useActionState<SettingsState, FormData>(saveStripeAction, undefined);
  return (
    <form action={action} className="max-w-xl space-y-4">
      <label className="flex items-center gap-2 text-sm font-medium"><input type="checkbox" name="enabled" defaultChecked={enabled} /> Take card payments with Stripe</label>
      <label className="block text-sm font-medium">Secret key<input name="secretKey" type="password" autoComplete="off" placeholder={hasKeys ? "Saved. Leave blank to keep." : "sk_test_…"} className={`${inputClass} mt-1`} /></label>
      <label className="block text-sm font-medium">Webhook signing secret<input name="webhookSecret" type="password" autoComplete="off" placeholder={hasKeys ? "Saved. Leave blank to keep." : "whsec_…"} className={`${inputClass} mt-1`} /></label>
      <p className="text-sm text-neutral-600">In Stripe, add a webhook endpoint at <code className="break-all">{webhookUrl}</code> for the event <code>checkout.session.completed</code>.</p>
      {state?.error ? <p role="alert" className="text-sm text-red-600">{state.error}</p> : null}
      {state?.saved ? <p className="text-sm text-green-700">Saved.</p> : null}
      <button type="submit" disabled={pending} className={`${buttonClass} w-auto`}>Save</button>
    </form>
  );
}
