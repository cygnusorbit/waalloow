"use client";
import { useActionState } from "react";
import { createPageAction, type PageFormState } from "@/core/pages/actions";
import { PAGE_TEMPLATES } from "@/core/pages/templates";
import { SelectField, TextField } from "./platform-settings-forms";
import { FormCard, FormMessage } from "./ui/form-card";
import { useAutoSlug } from "./use-auto-slug";

export function CreatePageForm() {
  const [state, action, pending] = useActionState<PageFormState, FormData>(createPageAction, undefined);
  const address = useAutoSlug(100);
  return (
    <form action={action} onReset={address.reset}>
      <FormCard title="Create a page" button="Create page" pending={pending} messages={state?.error ? <FormMessage kind="error">{state.error}</FormMessage> : null}>
        <TextField label="Title" name="title" required defaultValue="" onValue={address.fromName} />
        <TextField label="Address (/…)" name="slug" defaultValue="" value={address.slug} onValue={address.fromHand} hint="Follows the title. Edit it to choose your own, or empty it to make it from the title." />
        <SelectField label="Start from" name="template" wide defaultValue="landing" options={PAGE_TEMPLATES.map((t) => ({ value: t.key, label: `${t.name} — ${t.description}` }))} />
      </FormCard>
    </form>
  );
}
