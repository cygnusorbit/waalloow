"use client";
import { useActionState } from "react";
import { saveStripeAction, type SettingsState } from "@/core/payments/actions";
import { SwitchRow, TextField } from "./platform-settings-forms";
import { FormCard, FormMessage } from "./ui/form-card";
import { ToggleSwitch } from "./toggle-switch";

export function StripeForm({ title, enabled, hasKeys, webhookUrl }: { title: string; enabled: boolean; hasKeys: boolean; webhookUrl: string }) {
  const [state, action, pending] = useActionState<SettingsState, FormData>(saveStripeAction, undefined);
  const messages = (
    <>
      {state?.error ? <FormMessage kind="error">{state.error}</FormMessage> : null}
      {state?.saved ? <FormMessage kind="saved">Saved.</FormMessage> : null}
    </>
  );
  return (
    <form action={action}>
      <FormCard title={title} pending={pending} messages={messages}>
        <SwitchRow><ToggleSwitch name="enabled" defaultChecked={enabled} label="Take card payments with Stripe" /></SwitchRow>
        <TextField label="Secret key" name="secretKey" type="password" defaultValue="" placeholder={hasKeys ? "Saved. Leave blank to keep." : "sk_test_…"} />
        <TextField label="Webhook signing secret" name="webhookSecret" type="password" defaultValue="" placeholder={hasKeys ? "Saved. Leave blank to keep." : "whsec_…"} />
        <p className="text-[0.8125rem] text-muted md:col-span-2">In Stripe, add a webhook endpoint at <code className="break-all">{webhookUrl}</code> for the events <code>checkout.session.completed</code>, <code>invoice.paid</code>, <code>invoice.payment_failed</code> and <code>customer.subscription.deleted</code>.</p>
      </FormCard>
    </form>
  );
}
