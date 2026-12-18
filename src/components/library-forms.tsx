"use client";
import { useActionState, useId } from "react";
import { removeLibraryItemAction, shareBackdropAction, type LibraryState } from "@/core/workspaces/library-actions";
import { inputClass } from "./auth-form-styles";
import { buttonStyles } from "./ui/button";
import { ConfirmDelete } from "./ui/confirm-delete";
import { Field } from "./ui/field";
import { FormMessage } from "./ui/form-card";

export function ShareBackdropForm({ options }: { options: { id: string; label: string }[] }) {
  const [state, run, pending] = useActionState<LibraryState, FormData>(shareBackdropAction, undefined);
  const uid = useId();
  return (
    <form action={run} className="flex flex-wrap items-end gap-3">
      <Field label="Backdrop" htmlFor={`${uid}-p`}>
        <select id={`${uid}-p`} name="projectId" className={inputClass} defaultValue="">
          <option value="" disabled>Choose one of your backdrops</option>
          {options.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
        </select>
      </Field>
      <button type="submit" disabled={pending} className={buttonStyles("primary", "md")}>Share with workspace</button>
      {state?.error ? <FormMessage kind="error">{state.error}</FormMessage> : state?.saved ? <FormMessage kind="saved">Shared.</FormMessage> : null}
    </form>
  );
}

export function RemoveLibraryItem({ id, name }: { id: string; name: string }) {
  return <ConfirmDelete name={name} label="Remove from library" size="sm" onDelete={removeLibraryItemAction.bind(null, id)} />;
}
