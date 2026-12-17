"use client";
import { useActionState, useEffect, useId, useRef, useState } from "react";
import {
  addSuppressionAction, checkDomainAction, previewTemplateAction, removeSuppressionAction, resetTemplateAction, saveTemplateAction,
  type DomainCheckState, type EmailAdminState,
} from "@/core/email/stage3-actions";
import { inputClass } from "./auth-form-styles";
import { TextField } from "./platform-settings-forms";
import { buttonStyles } from "./ui/button";
import { Card, CardBody, CardHeader } from "./ui/card";
import { FormActions, FormGrid } from "./ui/field";
import { Icon } from "./ui/icons";
import { menuItemClass } from "./ui/menu-styles";
import { FormCard, FormMessage } from "./ui/form-card";

/**
 * A text box or text area with a "Dynamic tags" button at its right corner. Choosing a tag types {{tag}} at the cursor.
 * The box stays a normal uncontrolled field, so the saved form data is unchanged.
 */
function TagField({ label, name, defaultValue, groups, multiline, rows, maxLength, hint, wide }: { label: string; name: string; defaultValue: string; groups: TagGroup[]; multiline?: boolean; rows?: number; maxLength: number; hint?: string; wide?: boolean }) {
  const id = useId();
  const box = useRef<HTMLInputElement & HTMLTextAreaElement>(null);
  const wrap = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => { if (!wrap.current?.contains(e.target as Node)) setOpen(false); };
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("mousedown", onDown); document.removeEventListener("keydown", onKey); };
  }, [open]);
  const insert = (tag: string) => {
    const el = box.current;
    if (!el) return;
    const text = `{{${tag}}}`;
    const start = el.selectionStart ?? el.value.length;
    el.setRangeText(text, start, el.selectionEnd ?? start, "end");
    el.dispatchEvent(new Event("input", { bubbles: true }));
    el.focus();
    setOpen(false);
  };
  return (
    <div ref={wrap} className={`relative${wide ? " md:col-span-2" : ""}`}>
      <div className="mb-1 flex items-center justify-between gap-3">
        <label htmlFor={id} className="text-[0.8125rem] text-ink">{label}</label>
        <button type="button" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((o) => !o)} className={`${buttonStyles("secondary", "sm")} gap-1`}>
          <Icon name="plus" className="h-4 w-4" />Dynamic tags
        </button>
      </div>
      {open ? (
        <div role="menu" className="absolute end-0 top-9 z-20 max-h-80 w-80 max-w-full overflow-y-auto rounded-md border border-line bg-card p-1 shadow-card">
          {groups.map((g) => (
            <div key={g.title} role="group" aria-label={g.title}>
              <p className="px-3 pb-1 pt-2 text-[0.75rem] font-medium uppercase tracking-wide text-muted">{g.title}</p>
              {g.tags.map((tag) => (
                <button key={tag.key} type="button" role="menuitem" onClick={() => insert(tag.key)} className={`${menuItemClass} flex-col items-start gap-0`}>
                  <span className="font-mono text-[0.8125rem]">{`{{${tag.key}}}`}</span>
                  <span className="text-[0.8125rem] text-muted">{tag.help}</span>
                </button>
              ))}
            </div>
          ))}
        </div>
      ) : null}
      {multiline ? <textarea ref={box} id={id} name={name} defaultValue={defaultValue} maxLength={maxLength} rows={rows} className={`${inputClass} font-mono text-xs`} /> : <input ref={box} id={id} name={name} defaultValue={defaultValue} maxLength={maxLength} type="text" autoComplete="off" className={inputClass} />}
      {hint ? <p className="mt-1.5 text-[0.8125rem] text-muted">{hint}</p> : null}
    </div>
  );
}

export type TagGroup = { title: string; tags: { key: string; help: string }[] };

export function TemplateEditor({ kind, label, when, placeholders, general, subject, text, custom }: { kind: string; label: string; when: string; placeholders: Record<string, string>; general: { key: string; group: string; help: string }[]; subject: string; text: string; custom: boolean }) {
  const [saveState, save, saving] = useActionState<EmailAdminState, FormData>(saveTemplateAction, undefined);
  const [previewState, preview, previewing] = useActionState<EmailAdminState, FormData>(previewTemplateAction, undefined);
  const [resetState, reset, resetting] = useActionState<EmailAdminState, FormData>(resetTemplateAction, undefined);
  const error = saveState?.error ?? previewState?.error ?? resetState?.error;
  const groups: TagGroup[] = [
    { title: "This email", tags: Object.entries(placeholders).map(([key, help]) => ({ key, help })) },
    ...["Customer", "Site", "Date"].map((title) => ({ title, tags: general.filter((g) => g.group === title).map(({ key, help }) => ({ key, help })) })),
  ].filter((g) => g.tags.length > 0);
  return (
    <Card>
      <CardHeader title={label} subtitle={`${custom ? "Your wording." : "Default wording."} ${when}`} />
      <CardBody className="pt-0">
        <form key={`${subject}|${text}`} action={save}>
          <input type="hidden" name="kind" value={kind} />
          <FormGrid>
            <TagField label="Subject" name="subject" wide maxLength={150} defaultValue={subject} groups={groups} />
            <TagField label="Message" name="text" wide multiline defaultValue={text} rows={8} maxLength={5000} groups={groups} hint="Every email needs {{link}}. Use Dynamic tags to add the others." />
          </FormGrid>
          <div className="mt-4 space-y-1">
            {error ? <FormMessage kind="error">{error}</FormMessage> : null}
            {saveState?.saved ? <FormMessage kind="saved">Saved.</FormMessage> : null}
            {resetState?.saved ? <FormMessage kind="saved">Back to the default wording.</FormMessage> : null}
          </div>
          <FormActions>
            {custom ? <button type="submit" formAction={reset} disabled={resetting} className={buttonStyles("secondary", "md")}>Reset to default</button> : null}
            <button type="submit" formAction={preview} disabled={previewing} className={buttonStyles("secondary", "md")}>Preview</button>
            <button type="submit" disabled={saving} className={buttonStyles("primary", "md", "ml-auto")}>Save</button>
          </FormActions>
        </form>
        {previewState?.preview ? (
          <div className="mt-6 rounded-md bg-shell p-4 text-[0.9375rem] text-ink" aria-live="polite">
            <p className="font-medium">{previewState.preview.subject}</p>
            <pre className="mt-2 whitespace-pre-wrap font-sans">{previewState.preview.text}</pre>
            <p className="mt-2 text-[0.8125rem] text-muted">Sample values. Nothing was sent.</p>
          </div>
        ) : null}
      </CardBody>
    </Card>
  );
}

export function AddSuppressionForm() {
  const [state, run, pending] = useActionState<EmailAdminState, FormData>(addSuppressionAction, undefined);
  return (
    <form key={state?.saved ? "saved" : "form"} action={run}>
      <FormCard bare button="Add address" pending={pending} messages={state?.error ? <FormMessage kind="error">{state.error}</FormMessage> : null}>
        <TextField label="Email address" name="email" type="email" required defaultValue="" />
        <TextField label="Note (optional)" name="note" maxLength={191} defaultValue="" />
      </FormCard>
    </form>
  );
}

export function RemoveSuppressionForm({ id }: { id: string }) {
  const [state, run, pending] = useActionState<EmailAdminState, FormData>(removeSuppressionAction, undefined);
  return (
    <form action={run}>
      <input type="hidden" name="id" value={id} />
      <button type="submit" disabled={pending} className="text-[0.8125rem] text-danger-ink underline">Remove</button>
      {state?.error ? <span role="alert" className="ms-2 text-xs text-danger-ink">{state.error}</span> : null}
    </form>
  );
}

const STATUS_STYLE: Record<string, string> = { ok: "text-success-ink", warn: "text-warning-ink", missing: "text-danger-ink", error: "text-danger-ink", skipped: "text-muted" };
const STATUS_WORD: Record<string, string> = { ok: "OK", warn: "Check", missing: "Missing", error: "Error", skipped: "Not checked" };

export function DomainCheckForm({ domain }: { domain: string }) {
  const [state, run, pending] = useActionState<DomainCheckState, FormData>(checkDomainAction, undefined);
  const r = state?.result;
  const messages = (
    <>
      {state?.error ? <FormMessage kind="error">{state.error}</FormMessage> : null}
      {r ? (
        <ul className="space-y-2 text-[0.9375rem]" aria-live="polite">
          {([["SPF", r.spf], ["DKIM", r.dkim], ["DMARC", r.dmarc]] as const).map(([name, c]) => (
            <li key={name}><span className="font-medium text-ink">{name}: </span><span className={STATUS_STYLE[c.status]}>{STATUS_WORD[c.status]}</span> <span className="text-muted">{c.summary}</span></li>
          ))}
        </ul>
      ) : null}
    </>
  );
  return (
    <form action={run}>
      <FormCard button="Check domain" pending={pending} messages={messages}>
        <TextField label="Domain" name="domain" defaultValue={domain} placeholder="example.com" />
        <TextField label="DKIM selector (optional)" name="selector" defaultValue="" placeholder="google" />
      </FormCard>
    </form>
  );
}
