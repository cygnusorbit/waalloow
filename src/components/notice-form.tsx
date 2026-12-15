"use client";
import { useActionState } from "react";
import { saveNoticeAction, type NoticeState } from "@/core/notice/actions";
import type { Notice } from "@/core/notice/notice";
import { buttonClass, inputClass } from "./auth-form-styles";

export function NoticeForm({ value }: { value: Notice }) {
  const [state, action, pending] = useActionState<NoticeState, FormData>(saveNoticeAction, undefined);
  return (
    <form action={action} className="max-w-xl space-y-4">
      <label className="flex items-center gap-2 text-sm font-medium"><input type="checkbox" name="enabled" defaultChecked={value.enabled} /> Show the banner to signed-in customers</label>
      <label className="block text-sm font-medium">Message<input name="text" maxLength={200} defaultValue={value.text} className={`${inputClass} mt-1`} /></label>
      <label className="block text-sm font-medium">Link text (optional)<input name="linkLabel" maxLength={40} defaultValue={value.linkLabel} className={`${inputClass} mt-1`} /></label>
      <label className="block text-sm font-medium">Link address (optional)<input name="href" defaultValue={value.href} className={`${inputClass} mt-1`} /></label>
      {state?.error ? <p role="alert" className="text-sm text-red-600">{state.error}</p> : null}
      {state?.saved ? <p className="text-sm text-green-700">Saved.</p> : null}
      <button type="submit" disabled={pending} className={`${buttonClass} w-auto`}>Save</button>
    </form>
  );
}
