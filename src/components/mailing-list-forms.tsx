"use client";
import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import { inputClass } from "./auth-form-styles";
import { createMailingListAction, deleteMailingListAction, moveOptinsToListAction, setDefaultMailingListAction, setOptinListsAction, updateMailingListAction, type ListFormState } from "@/core/email/mailing-list-actions";
import { TextAreaField, TextField } from "./platform-settings-forms";
import { buttonStyles } from "./ui/button";
import { ConfirmDelete } from "./ui/confirm-delete";
import { FormMessage } from "./ui/form-card";
import { ModalButton } from "./ui/modal";

/** The inside of the Add Mailing List popup: a name and a description. A saved list closes the popup and the page refreshes with it. */
export function AddMailingListForm() {
  const [state, action, pending] = useActionState<ListFormState, FormData>(createMailingListAction, undefined);
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (!state?.saved) return;
    form.current?.reset();
    form.current?.closest("dialog")?.close();
  }, [state]);
  return (
    <form ref={form} action={action} className="space-y-4">
      <TextField label="Name" name="name" required maxLength={80} defaultValue="" />
      <TextAreaField label="Description" name="description" maxLength={300} rows={3} defaultValue="" />
      {state?.error ? <FormMessage kind="error">{state.error}</FormMessage> : null}
      <div className="flex justify-end">
        <button type="submit" disabled={pending} className={buttonStyles("primary", "md")}>Save</button>
      </div>
    </form>
  );
}

/** The inside of the Edit popup of a list: the same two fields, filled in. */
export function EditMailingListForm({ list }: { list: { id: string; name: string; description: string } }) {
  const [state, action, pending] = useActionState<ListFormState, FormData>(updateMailingListAction.bind(null, list.id), undefined);
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state?.saved) form.current?.closest("dialog")?.close();
  }, [state]);
  return (
    <form ref={form} action={action} className="space-y-4">
      <TextField label="Name" name="name" required maxLength={80} defaultValue={list.name} />
      <TextAreaField label="Description" name="description" maxLength={300} rows={3} defaultValue={list.description} />
      {state?.error ? <FormMessage kind="error">{state.error}</FormMessage> : null}
      <div className="flex justify-end">
        <button type="submit" disabled={pending} className={buttonStyles("primary", "md")}>Save</button>
      </div>
    </form>
  );
}

/** "Set as default", the pencil and the bin at the end of a mailing list row. The default list has no bin and no "Set as default". */
export function MailingListRowActions({ list }: { list: { id: string; name: string; description: string; isDefault: boolean; members: number } }) {
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const makeDefault = () => start(async () => setError((await setDefaultMailingListAction(list.id))?.error ?? ""));
  return (
    <div className="flex flex-wrap items-center gap-1">
      {list.isDefault ? null : <button type="button" disabled={pending} onClick={makeDefault} className={buttonStyles("secondary", "sm")}>Set as default</button>}
      <a href={`/admin/optins/export?list=${encodeURIComponent(list.id)}`} className={buttonStyles("secondary", "sm")} aria-label={`Export CSV of ${list.name}`}>Export CSV</a>
      {error ? <span role="alert" className="text-[0.8125rem] text-danger-ink">{error}</span> : null}
      <ModalButton icon="pencil" label={`Edit ${list.name}`} title="Edit mailing list"><EditMailingListForm list={list} /></ModalButton>
      {list.isDefault ? null : (
        <ConfirmDelete name={list.name} label="Delete mailing list" icon warning={list.members > 0 ? `Its ${list.members} ${list.members === 1 ? "subscriber stays" : "subscribers stay"} on the subscribers page but leave this list.` : "No subscribers are on it."} onDelete={deleteMailingListAction.bind(null, list.id)} />
      )}
    </div>
  );
}

/** "Move to mailing list" for the ticked rows of the table whose row boxes (name="id") belong to the form with this id. The people leave their other lists. */
export function BulkMoveToList({ formId, lists }: { formId: string; lists: { id: string; name: string }[] }) {
  const [listId, setListId] = useState("");
  const [note, setNote] = useState("");
  const [pending, start] = useTransition();
  const ticked = () => [...document.querySelectorAll<HTMLInputElement>(`input[type="checkbox"][name="id"][form="${formId}"]`)].filter((b) => b.checked).map((b) => b.value);
  const move = () => {
    const ids = ticked();
    if (ids.length === 0) return setNote("Tick at least one subscriber first.");
    if (!listId) return setNote("Choose a mailing list first.");
    start(async () => {
      const r = await moveOptinsToListAction(ids, listId);
      setNote(r.error ?? `Moved ${r.moved} ${r.moved === 1 ? "subscriber" : "subscribers"}.`);
    });
  };
  return (
    <div className="flex flex-wrap items-center gap-2">
      <select aria-label="Mailing list to move to" value={listId} onChange={(e) => { setListId(e.target.value); setNote(""); }} className={`${inputClass} w-48`}>
        <option value="">Choose a mailing list</option>
        {lists.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
      </select>
      <button type="button" disabled={pending} onClick={move} className={buttonStyles("secondary", "md")}>Move to mailing list</button>
      {note ? <span role="status" className="text-[0.8125rem] text-muted">{note}</span> : null}
    </div>
  );
}

/** A subscriber's mailing list, chosen from a dropdown, in the details popup. Saving puts the subscriber on that one list only. */
export function OptinListsForm({ optinId, lists, selected }: { optinId: string; lists: { id: string; name: string }[]; selected: string[] }) {
  const [state, action, pending] = useActionState<ListFormState, FormData>(setOptinListsAction.bind(null, optinId), undefined);
  return (
    <form action={action} className="mt-6 space-y-3 border-t border-line pt-5">
      <h3 className="text-[0.9375rem] font-medium text-ink">Mailing lists</h3>
      <select name="list" aria-label="Mailing list" defaultValue={selected[0] ?? ""} className={inputClass}>
        <option value="">No mailing list</option>
        {lists.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
      </select>
      {selected.length > 1 ? <p className="text-[0.8125rem] text-muted">This subscriber is on {selected.length} mailing lists. Saving keeps only the one chosen here.</p> : null}
      {state?.error ? <FormMessage kind="error">{state.error}</FormMessage> : null}
      {state?.saved ? <FormMessage kind="saved">Saved.</FormMessage> : null}
      <div className="flex justify-end">
        <button type="submit" disabled={pending} className={buttonStyles("primary", "md")}>Save</button>
      </div>
    </form>
  );
}
