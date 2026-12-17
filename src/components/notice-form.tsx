"use client";
import { useActionState } from "react";
import { saveNoticeAction, type NoticeState } from "@/core/notice/actions";
import type { Notice } from "@/core/notice/notice";
import { SwitchRow, TextField } from "./platform-settings-forms";
import { FormCard, FormMessage } from "./ui/form-card";
import { ToggleSwitch } from "./toggle-switch";

export function NoticeForm({ value }: { value: Notice }) {
  const [state, action, pending] = useActionState<NoticeState, FormData>(saveNoticeAction, undefined);
  const messages = (
    <>
      {state?.error ? <FormMessage kind="error">{state.error}</FormMessage> : null}
      {state?.saved ? <FormMessage kind="saved">Saved.</FormMessage> : null}
    </>
  );
  return (
    <form action={action}>
      <FormCard pending={pending} messages={messages}>
        <SwitchRow><ToggleSwitch name="enabled" defaultChecked={value.enabled} label="Show the banner to signed-in customers" /></SwitchRow>
        <TextField label="Message" name="text" wide defaultValue={value.text} />
        <TextField label="Link text (optional)" name="linkLabel" defaultValue={value.linkLabel} />
        <TextField label="Link address (optional)" name="href" defaultValue={value.href} />
      </FormCard>
    </form>
  );
}
