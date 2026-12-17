"use client";
import { useActionState } from "react";
import { askAssistantAction, type AssistState } from "@/modules/backscreen/assist-action";
import { SelectField, TextAreaField } from "./platform-settings-forms";
import { FormCard, FormMessage } from "./ui/form-card";

export function AssistantForm({ projectId, apps }: { projectId: string; apps: { key: string; name: string }[] }) {
  const [state, action, pending] = useActionState<AssistState, FormData>(askAssistantAction.bind(null, projectId), undefined);
  const messages = (
    <>
      {state?.error ? <FormMessage kind="error">{state.error}</FormMessage> : null}
      {state?.answer ? <p className="whitespace-pre-line rounded-md border border-line bg-shell p-3 text-[0.9375rem] text-ink">{state.answer}</p> : null}
    </>
  );
  return (
    <form action={action}>
      <FormCard button={pending ? "Thinking…" : "Ask"} pending={pending} messages={messages}>
        <SelectField label="Which app?" name="app" wide defaultValue={apps[0]?.key ?? ""} options={apps.map((a) => ({ value: a.key, label: a.name }))} />
        <TextAreaField label="Your question" name="question" required maxLength={500} rows={3} defaultValue="" />
      </FormCard>
    </form>
  );
}
