"use client";
import Link from "next/link";
import { useActionState } from "react";
import { createBulkBackdropsAction, type BulkState } from "@/modules/backscreen/bulk-actions";
import { inputClass } from "./auth-form-styles";
import { Field } from "./ui/field";
import { FormCard, FormMessage } from "./ui/form-card";

export function BulkGenerationForm({ backdrops, max }: { backdrops: { id: string; name: string }[]; max: number }) {
  const [state, action, pending] = useActionState<BulkState, FormData>(createBulkBackdropsAction, undefined);
  return (
    <form action={action} className="space-y-6">
      <FormCard
        title="Brand names and logos"
        subtitle={`Up to ${max} rows a run. No credits are used: the logo is placed on the picture you choose.`}
        button={pending ? "Creating backdrops…" : "Create backdrops"}
        pending={pending}
        messages={state?.error ? <FormMessage kind="error">{state.error}</FormMessage> : null}
      >
        <Field label="Backdrop" htmlFor="bulk-backdrop" wide>
          <select id="bulk-backdrop" name="backdropId" required className={inputClass} defaultValue="">
            <option value="" disabled>Pick a backdrop</option>
            {backdrops.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
          </select>
        </Field>
        <Field label="One brand per line" htmlFor="bulk-rows" wide hint="Type the brand name, or the brand name, a comma and the address of its logo picture. Without a logo the name is used as plain letters.">
          <textarea id="bulk-rows" name="rows" required rows={8} className={inputClass} placeholder={"Acme Studio\nBeta Bank, https://beta.example/logo.png"} />
        </Field>
      </FormCard>
      {state?.results ? (
        <ul className="divide-y divide-line rounded-md border border-line bg-surface text-[0.9375rem]" aria-label="Results">
          {state.results.map((r, i) => (
            <li key={i} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
              <span className="text-ink">{r.brandName}{r.note ? <span className="block text-[0.8125rem] text-muted">{r.note}</span> : null}</span>
              {r.projectId ? <Link className="text-primary hover:underline" href={`/app/backscreen/${r.projectId}`}>Open</Link> : <span role="alert" className="text-[0.8125rem] text-danger-ink">{r.error}</span>}
            </li>
          ))}
        </ul>
      ) : null}
    </form>
  );
}
