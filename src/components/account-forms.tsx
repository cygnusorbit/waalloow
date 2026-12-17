"use client";
import { useActionState } from "react";
import { deleteAccountAction, saveProfileAction, signOutOtherDevicesAction, unsubscribeMarketingAction, type AccountState } from "@/core/account/actions";
import { TextField } from "./platform-settings-forms";
import { buttonStyles } from "./ui/button";
import { FormCard, FormMessage } from "./ui/form-card";

const Message = ({ state, ok }: { state: AccountState; ok: string }) =>
  state?.error ? <FormMessage kind="error">{state.error}</FormMessage> : state?.saved && ok ? <FormMessage kind="saved">{ok}</FormMessage> : null;

/** Inside the Profile section card the page already draws. */
export function ProfileForm({ name, email }: { name: string; email: string }) {
  const [state, action, pending] = useActionState<AccountState, FormData>(saveProfileAction, undefined);
  return (
    <form action={action}>
      <FormCard bare pending={pending} messages={<Message state={state} ok="Saved." />}>
        <TextField label="Name" name="name" required maxLength={80} defaultValue={name} hint={`Email: ${email}`} />
      </FormCard>
    </form>
  );
}

export function SignOutOthersForm() {
  const [state, action, pending] = useActionState<AccountState>(signOutOtherDevicesAction, undefined);
  return (
    <form action={action} className="space-y-2">
      <Message state={state} ok="Signed out everywhere else." />
      <button type="submit" disabled={pending} className={buttonStyles("secondary", "md")}>Sign out of all other devices</button>
    </form>
  );
}

export function UnsubscribeForm() {
  const [state, action, pending] = useActionState<AccountState>(unsubscribeMarketingAction, undefined);
  return (
    <form action={action} className="space-y-2">
      <Message state={state} ok="You are unsubscribed." />
      <button type="submit" disabled={pending} className={buttonStyles("secondary", "md")}>Unsubscribe from marketing emails</button>
    </form>
  );
}

export function DeleteAccountForm({ email }: { email: string }) {
  const [state, action, pending] = useActionState<AccountState, FormData>(deleteAccountAction, undefined);
  return (
    <form action={action}>
      <FormCard bare button="Delete my account" pending={pending} messages={<Message state={state} ok="" />}>
        <TextField label={`Type your email to confirm (${email})`} name="confirm" wide defaultValue="" />
      </FormCard>
    </form>
  );
}
