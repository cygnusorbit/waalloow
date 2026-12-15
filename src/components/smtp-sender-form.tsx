"use client";
import { useActionState } from "react";
import { saveEmailSettingsAction, type EmailState } from "@/core/email/actions";
import { buttonClass, inputClass } from "./auth-form-styles";
import { ToggleSwitch } from "./toggle-switch";

type Values = { host: string; port: string; secure: boolean; user: string; hasPassword: boolean; fromName: string; fromAddress: string };

export function SmtpSenderForm({ values }: { values: Values }) {
  const [state, action, pending] = useActionState<EmailState, FormData>(saveEmailSettingsAction, undefined);
  // A new key after a save remounts the form, so every field shows what is now saved.
  const formKey = [values.host, values.port, values.secure, values.user, values.hasPassword, values.fromName, values.fromAddress].join("|");
  return (
    <form key={formKey} action={action} className="max-w-xl space-y-4">
      <label className="block text-sm font-medium">Host<input name="host" required defaultValue={values.host} placeholder="smtp.gmail.com" autoComplete="off" className={`${inputClass} mt-1`} /></label>
      <label className="block text-sm font-medium">Port<input name="port" required inputMode="numeric" defaultValue={values.port} placeholder="465" autoComplete="off" className={`${inputClass} mt-1`} /></label>
      <ToggleSwitch name="secure" label="Secure connection (use for port 465)" defaultChecked={values.secure} />
      <label className="block text-sm font-medium">Username<input name="user" defaultValue={values.user} placeholder="you@gmail.com" autoComplete="off" className={`${inputClass} mt-1`} /></label>
      <label className="block text-sm font-medium">Password<input name="pass" type="password" autoComplete="new-password" placeholder={values.hasPassword ? "Saved. Leave blank to keep." : "App password"} className={`${inputClass} mt-1`} /></label>
      <label className="block text-sm font-medium">Sender name<input name="fromName" maxLength={80} defaultValue={values.fromName} placeholder="WaallooW" autoComplete="off" className={`${inputClass} mt-1`} /></label>
      <label className="block text-sm font-medium">Sender address<input name="fromAddress" type="email" required defaultValue={values.fromAddress} placeholder="you@gmail.com" autoComplete="off" className={`${inputClass} mt-1`} /></label>
      <ToggleSwitch name="test" label="Send a test email to me after saving" defaultChecked />
      {state?.error ? <p role="alert" className="text-sm text-red-600">{state.error}</p> : null}
      {state?.saved ? <p className="text-sm text-green-700">Saved.</p> : null}
      {state?.test ? <p role={state.test.ok ? "status" : "alert"} className={`text-sm ${state.test.ok ? "text-green-700" : "text-red-600"}`}>{state.test.message}</p> : null}
      <button type="submit" disabled={pending} className={`${buttonClass} w-auto`}>Save</button>
    </form>
  );
}
