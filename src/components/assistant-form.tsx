"use client";
import { useActionState } from "react";
import { askAssistantAction, type AssistState } from "@/modules/backscreen/assist-action";
import { buttonClass, inputClass } from "./auth-form-styles";

export function AssistantForm({ projectId, apps }: { projectId: string; apps: { key: string; name: string }[] }) {
  const [state, action, pending] = useActionState<AssistState, FormData>(askAssistantAction.bind(null, projectId), undefined);
  return (
    <form action={action} className="max-w-xl space-y-3">
      <label className="block text-sm font-medium">Which app?
        <select name="app" className={`${inputClass} mt-1`}>{apps.map((a) => <option key={a.key} value={a.key}>{a.name}</option>)}</select>
      </label>
      <label className="block text-sm font-medium">Your question
        <textarea name="question" required maxLength={500} rows={3} className={`${inputClass} mt-1`} />
      </label>
      <button type="submit" disabled={pending} className={`${buttonClass} w-auto`}>{pending ? "Thinking…" : "Ask"}</button>
      {state?.error ? <p role="alert" className="text-sm text-red-600">{state.error}</p> : null}
      {state?.answer ? <p className="whitespace-pre-line rounded-lg border border-neutral-200 bg-neutral-50 p-3 text-sm">{state.answer}</p> : null}
    </form>
  );
}
