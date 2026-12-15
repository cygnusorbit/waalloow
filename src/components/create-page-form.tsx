"use client";
import { useActionState } from "react";
import { createPageAction, type PageFormState } from "@/core/pages/actions";
import { PAGE_TEMPLATES } from "@/core/pages/templates";
import { buttonClass, inputClass } from "./auth-form-styles";

export function CreatePageForm() {
  const [state, action, pending] = useActionState<PageFormState, FormData>(createPageAction, undefined);
  return (
    <form action={action} className="flex max-w-xl flex-wrap items-end gap-3">
      <label className="text-sm font-medium">Title<input name="title" required className={`${inputClass} mt-1`} /></label>
      <label className="text-sm font-medium">Address (/p/…)<input name="slug" required className={`${inputClass} mt-1`} /></label>
      <label className="text-sm font-medium">Start from
        <select name="template" defaultValue="landing" className={`${inputClass} mt-1`}>
          {PAGE_TEMPLATES.map((t) => <option key={t.key} value={t.key}>{t.name} — {t.description}</option>)}
        </select>
      </label>
      <button type="submit" disabled={pending} className={`${buttonClass} w-auto`}>Create page</button>
      {state?.error ? <p role="alert" className="w-full text-sm text-red-600">{state.error}</p> : null}
    </form>
  );
}
