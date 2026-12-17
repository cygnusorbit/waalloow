"use client";
import { useActionState } from "react";
import { disconnectGmailAction, saveGoogleClientAction, type GoogleClientState } from "@/core/email/google-actions";
import { TextField } from "./platform-settings-forms";
import { buttonStyles } from "./ui/button";
import { FormCard, FormMessage } from "./ui/form-card";

type Props = { clientId: string; hasSecret: boolean; address: string; redirectUri: string };

export function GmailConnectForm({ clientId, hasSecret, address, redirectUri }: Props) {
  const [state, action, pending] = useActionState<GoogleClientState, FormData>(saveGoogleClientAction, undefined);
  // A new key after a save remounts the form, so every field shows what is now saved.
  const formKey = [clientId, hasSecret, address].join("|");
  const ready = Boolean(clientId && hasSecret);
  const messages = (
    <>
      {state?.error ? <FormMessage kind="error">{state.error}</FormMessage> : null}
      {state?.saved ? <FormMessage kind="saved">Saved.</FormMessage> : null}
    </>
  );
  return (
    <div className="space-y-6">
      <form key={formKey} action={action}>
        <FormCard pending={pending} messages={messages}>
          <div className="space-y-2 md:col-span-2">
            <p className="text-[0.9375rem] text-muted">In Google Cloud, create an OAuth client of type Web application and add this redirect address:</p>
            <code className="block break-all rounded-md border border-line px-3 py-2 text-xs text-ink">{redirectUri}</code>
          </div>
          <TextField label="Client ID" name="clientId" required defaultValue={clientId} />
          <TextField label="Client secret" name="clientSecret" type="password" defaultValue="" placeholder={hasSecret ? "Saved. Leave blank to keep." : ""} />
        </FormCard>
      </form>
      {address ? (
        <div className="flex flex-wrap items-center gap-3">
          <p className="text-[0.9375rem] font-medium text-ink">Connected as {address}</p>
          <form action={disconnectGmailAction}>
            <button type="submit" className={buttonStyles("secondary", "md")}>Disconnect</button>
          </form>
        </div>
      ) : ready ? (
        <a href="/admin/smtp-sender/connect" className={buttonStyles("primary", "md")}>Connect to Gmail</a>
      ) : (
        <div className="space-y-2">
          <button type="button" disabled className={buttonStyles("primary", "md")}>Connect to Gmail</button>
          <p className="text-[0.9375rem] text-muted">Save the Client ID and Client secret first.</p>
        </div>
      )}
    </div>
  );
}
