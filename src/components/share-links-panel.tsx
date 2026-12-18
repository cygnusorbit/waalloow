"use client";
import { useActionState, useId, useState, useTransition } from "react";
import { createShareLinkAction, revokeShareLinkAction, type ShareState } from "@/modules/backscreen/share-actions";
import { SHARE_EXPIRY_CHOICES } from "@/modules/backscreen/share-rules";
import { inputClass } from "./auth-form-styles";
import { buttonStyles } from "./ui/button";
import { Field } from "./ui/field";
import { FormMessage } from "./ui/form-card";

export type ShareLinkItem = { id: string; created: string; expires: string; state: "active" | "expired" | "off" };

const STATE_LABEL = { active: "Works", expired: "Expired", off: "Turned off" } as const;

function TurnOff({ id }: { id: string }) {
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  if (!asking) return <button type="button" onClick={() => setAsking(true)} className={buttonStyles("secondary", "sm")}>Turn off link</button>;
  return (
    <span className="inline-flex flex-col gap-1 text-[0.8125rem]" aria-busy={pending}>
      <span>Turn off this link? Anyone who has it will see an error.</span>
      <span className="inline-flex gap-1">
        <button type="button" className={buttonStyles("dangerOutline", "sm")} onClick={() => { if (!pending) start(async () => { const r = await revokeShareLinkAction(id); setError(r?.error ?? ""); setAsking(false); }); }}>{pending ? "Working..." : "Yes, turn off"}</button>
        <button type="button" className={buttonStyles("secondary", "sm")} onClick={() => setAsking(false)}>Keep it</button>
      </span>
      {error ? <FormMessage kind="error">{error}</FormMessage> : null}
    </span>
  );
}

/** The owner's Share link box on a backdrop: make a link, copy it once, see the links and turn them off. */
export function ShareLinksPanel({ projectId, links, readOnly = false }: { projectId: string; links: ShareLinkItem[]; readOnly?: boolean }) {
  const [state, run, pending] = useActionState<ShareState, FormData>(createShareLinkAction.bind(null, projectId), undefined);
  const [copied, setCopied] = useState(false);
  const uid = useId();
  const copy = async (url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };
  return (
    <section aria-labelledby={`${uid}-h`} className="space-y-3 rounded-lg border border-neutral-200 p-4">
      <h2 id={`${uid}-h`} className="font-semibold">Share link</h2>
      <p className="text-sm text-neutral-600">Anyone with the link can see the free sample of this backdrop (with its watermark). They cannot download the full-quality file.</p>
      {readOnly ? null : (
        <form action={run} className="flex flex-wrap items-end gap-3">
          <Field label="Link works for" htmlFor={`${uid}-e`}>
            <select id={`${uid}-e`} name="expiry" className={inputClass} defaultValue="7">
              {SHARE_EXPIRY_CHOICES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
            </select>
          </Field>
          <button type="submit" disabled={pending} className={buttonStyles("primary", "md")}>Create share link</button>
        </form>
      )}
      {state?.error ? <FormMessage kind="error">{state.error}</FormMessage> : null}
      {state?.url ? (
        <div className="space-y-2 rounded-lg border border-green-300 bg-green-50 p-3 text-sm text-green-900" role="status">
          <p className="font-medium">Your link is ready. Copy it now, because it is not shown again.</p>
          <div className="flex flex-wrap gap-2">
            <input readOnly value={state.url} aria-label="Share link" onFocus={(e) => e.currentTarget.select()} className={`${inputClass} min-w-0 flex-1`} />
            <button type="button" onClick={() => copy(state.url as string)} className={buttonStyles("secondary", "md")}>{copied ? "Copied" : "Copy link"}</button>
          </div>
        </div>
      ) : null}
      {links.length ? (
        <ul className="divide-y divide-neutral-200 text-sm">
          {links.map((l) => (
            <li key={l.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
              <span>
                <span className="font-medium">{STATE_LABEL[l.state]}</span>
                <span className="text-neutral-600"> · made {l.created} · {l.expires}</span>
              </span>
              {l.state === "active" && !readOnly ? <TurnOff id={l.id} /> : null}
            </li>
          ))}
        </ul>
      ) : <p className="text-sm text-neutral-600">No links yet.</p>}
    </section>
  );
}
