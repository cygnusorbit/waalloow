"use client";
import Link from "next/link";
import { useActionState } from "react";
import { requestMagicLinkAction, type MagicState } from "@/modules/backscreen/signup-action";
import { buttonClass, inputClass } from "./auth-form-styles";
import { ToggleSwitch } from "./toggle-switch";

export function MagicLinkForm({ mode, optinText, mailingListId }: { mode: "signup" | "login"; optinText?: string; mailingListId?: string }) {
  const [state, action, pending] = useActionState<MagicState, FormData>(requestMagicLinkAction, undefined);
  if (state?.sentTo) {
    return (
      <div role="status" className="space-y-2 rounded-md bg-green-50 p-4 text-sm text-green-900">
        <p className="font-medium">Check your email</p>
        <p>We sent a link to {state.sentTo}. It works once and expires in 15 minutes.</p>
      </div>
    );
  }
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="next" value={mode === "login" ? "/app" : "/app/backscreen/create"} />
      {mailingListId ? <input type="hidden" name="mailingListId" value={mailingListId} /> : null}
      {mode === "signup" ? <label className="block text-sm font-medium">Name<input name="name" autoComplete="name" className={`${inputClass} mt-1`} /></label> : null}
      <label className="block text-sm font-medium">Email<input name="email" type="email" required autoComplete="email" className={`${inputClass} mt-1`} /></label>
      {mode === "signup" && optinText ? <ToggleSwitch name="optin" label={optinText} /> : null}
      {state?.error ? <p role="alert" className="text-sm text-red-600">{state.error}</p> : null}
      <button type="submit" disabled={pending} className={buttonClass}>{pending ? "Sending…" : mode === "signup" ? "Email me a link to get started" : "Email me a sign-in link"}</button>
      {mode === "signup" ? (
        <p className="text-sm text-neutral-600">No password needed. Already registered? <Link href="/login" className="underline">Sign in</Link></p>
      ) : null}
    </form>
  );
}
