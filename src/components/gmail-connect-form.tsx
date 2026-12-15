"use client";
import { useActionState } from "react";
import { disconnectGmailAction, saveGoogleClientAction, type GoogleClientState } from "@/core/email/google-actions";
import { buttonClass, inputClass } from "./auth-form-styles";

type Props = { clientId: string; hasSecret: boolean; address: string; redirectUri: string };

export function GmailConnectForm({ clientId, hasSecret, address, redirectUri }: Props) {
  const [state, action, pending] = useActionState<GoogleClientState, FormData>(saveGoogleClientAction, undefined);
  // A new key after a save remounts the form, so every field shows what is now saved.
  const formKey = [clientId, hasSecret, address].join("|");
  const ready = Boolean(clientId && hasSecret);
  return (
    <div className="max-w-xl space-y-4">
      <p className="text-sm text-neutral-600">In Google Cloud, create an OAuth client of type Web application and add this redirect address:</p>
      <code className="block break-all rounded-(--radius) border border-neutral-300 px-3 py-2 text-xs">{redirectUri}</code>
      <form key={formKey} action={action} className="space-y-4">
        <label className="block text-sm font-medium">Client ID<input name="clientId" required defaultValue={clientId} autoComplete="off" className={`${inputClass} mt-1`} /></label>
        <label className="block text-sm font-medium">Client secret<input name="clientSecret" type="password" autoComplete="new-password" placeholder={hasSecret ? "Saved. Leave blank to keep." : ""} className={`${inputClass} mt-1`} /></label>
        {state?.error ? <p role="alert" className="text-sm text-red-600">{state.error}</p> : null}
        {state?.saved ? <p className="text-sm text-green-700">Saved.</p> : null}
        <button type="submit" disabled={pending} className={`${buttonClass} w-auto`}>Save</button>
      </form>
      {address ? (
        <div className="flex flex-wrap items-center gap-3">
          <p className="text-sm font-medium">Connected as {address}</p>
          <form action={disconnectGmailAction}>
            <button type="submit" className={`${buttonClass} w-auto`}>Disconnect</button>
          </form>
        </div>
      ) : ready ? (
        <a href="/admin/smtp-sender/connect" className={`${buttonClass} inline-block w-auto text-center`}>Connect to Gmail</a>
      ) : (
        <div className="space-y-2">
          <button type="button" disabled className={`${buttonClass} w-auto`}>Connect to Gmail</button>
          <p className="text-sm text-neutral-600">Save the Client ID and Client secret first.</p>
        </div>
      )}
    </div>
  );
}
