"use client";
import { useActionState } from "react";
import { saveEmailSettingsAction, type EmailState } from "@/core/email/actions";
import { SwitchRow, TextField } from "./platform-settings-forms";
import { FormCard, FormMessage } from "./ui/form-card";
import { ToggleSwitch } from "./toggle-switch";

type Values = { host: string; port: string; secure: boolean; user: string; hasPassword: boolean; fromName: string; fromAddress: string };

export function SmtpSenderForm({ values }: { values: Values }) {
  const [state, action, pending] = useActionState<EmailState, FormData>(saveEmailSettingsAction, undefined);
  // A new key after a save remounts the form, so every field shows what is now saved.
  const formKey = [values.host, values.port, values.secure, values.user, values.hasPassword, values.fromName, values.fromAddress].join("|");
  const messages = (
    <>
      {state?.error ? <FormMessage kind="error">{state.error}</FormMessage> : null}
      {state?.saved ? <FormMessage kind="saved">Saved.</FormMessage> : null}
      {state?.test ? <FormMessage kind={state.test.ok ? "saved" : "error"}>{state.test.message}</FormMessage> : null}
    </>
  );
  return (
    <form key={formKey} action={action}>
      <FormCard pending={pending} messages={messages}>
        <TextField label="Host" name="host" required defaultValue={values.host} placeholder="smtp.gmail.com" />
        <TextField label="Port" name="port" required inputMode="numeric" defaultValue={values.port} placeholder="465" />
        <SwitchRow><ToggleSwitch name="secure" label="Secure connection (use for port 465)" defaultChecked={values.secure} /></SwitchRow>
        <TextField label="Username" name="user" defaultValue={values.user} placeholder="you@gmail.com" />
        <TextField label="Password" name="pass" type="password" defaultValue="" placeholder={values.hasPassword ? "Saved. Leave blank to keep." : "App password"} />
        <TextField label="Sender name" name="fromName" defaultValue={values.fromName} placeholder="WaallooW" />
        <TextField label="Sender address" name="fromAddress" type="email" required defaultValue={values.fromAddress} placeholder="you@gmail.com" />
        <SwitchRow><ToggleSwitch name="test" label="Send a test email to me after saving" defaultChecked /></SwitchRow>
      </FormCard>
    </form>
  );
}
