"use client";
import { useActionState } from "react";
import { deleteAccountAction, saveProfileAction, signOutOtherDevicesAction, unsubscribeMarketingAction, type AccountState } from "@/core/account/actions";
import { buttonClass, inputClass } from "./auth-form-styles";

const Message = ({ state, ok }: { state: AccountState; ok: string }) =>
  state?.error ? <p role="alert" className="text-sm text-red-600">{state.error}</p> : state?.saved ? <p role="status" className="text-sm text-green-700">{ok}</p> : null;

export function ProfileForm({ name, email }: { name: string; email: string }) {
  const [state, action, pending] = useActionState<AccountState, FormData>(saveProfileAction, undefined);
  return (
    <form action={action} className="max-w-sm space-y-3">
      <label className="block text-sm font-medium">Name<input name="name" required maxLength={80} defaultValue={name} className={`${inputClass} mt-1`} /></label>
      <p className="text-sm text-neutral-600">Email: {email}</p>
      <Message state={state} ok="Saved." />
      <button type="submit" disabled={pending} className={`${buttonClass} w-auto`}>Save</button>
    </form>
  );
}

export function SignOutOthersForm() {
  const [state, action, pending] = useActionState<AccountState>(signOutOtherDevicesAction, undefined);
  return (
    <form action={action} className="space-y-2">
      <Message state={state} ok="Signed out everywhere else." />
      <button type="submit" disabled={pending} className={`${buttonClass} w-auto`}>Sign out of all other devices</button>
    </form>
  );
}

export function UnsubscribeForm() {
  const [state, action, pending] = useActionState<AccountState>(unsubscribeMarketingAction, undefined);
  return (
    <form action={action} className="space-y-2">
      <Message state={state} ok="You are unsubscribed." />
      <button type="submit" disabled={pending} className={`${buttonClass} w-auto`}>Unsubscribe from marketing emails</button>
    </form>
  );
}

export function DeleteAccountForm({ email }: { email: string }) {
  const [state, action, pending] = useActionState<AccountState, FormData>(deleteAccountAction, undefined);
  return (
    <form action={action} className="max-w-sm space-y-3">
      <label className="block text-sm font-medium">Type your email to confirm ({email})<input name="confirm" autoComplete="off" className={`${inputClass} mt-1`} /></label>
      <Message state={state} ok="" />
      <button type="submit" disabled={pending} className="rounded border border-red-300 px-4 py-2 text-sm font-medium text-red-700 hover:bg-red-50 disabled:opacity-60">Delete my account</button>
    </form>
  );
}
