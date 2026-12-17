"use client";
import { useActionState, useEffect, useId, useRef } from "react";
import { addPackAction, deletePackAction, reorderPacksAction, saveManualInstructionsAction, savePackAction, type CreditState } from "@/core/payments/credit-actions";
import { inputClass } from "./auth-form-styles";
import { buttonStyles } from "./ui/button";
import { Card, CardBody, CardHeader } from "./ui/card";
import { Collapsible } from "./ui/collapsible";
import { ConfirmDelete } from "./ui/confirm-delete";
import { Field, FormActions, FormGrid } from "./ui/field";
import { MoneyInput } from "./ui/money-input";
import { SortableList } from "./ui/sortable-list";

/** One credit pack as the page hands it over. summary is the line shown while the card is closed. */
export type PackRow = { id: string; name: string; credits: string; price: string; symbol: string; summary: string; currencyNote: string };

export function CreatePackForm({ symbol, currency }: { symbol: string; currency: string }) {
  const [state, action, pending] = useActionState<CreditState, FormData>(addPackAction, undefined);
  const uid = useId();
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state?.done) form.current?.reset();
  }, [state]);
  return (
    <form ref={form} action={action}>
      <Card>
        <CardHeader title="Add a credit pack" subtitle={`Extra credits customers can buy when the credits in their plan run out. Prices are in ${currency}.`} />
        <CardBody className="pt-0">
          <FormGrid>
            <Field label="Name" htmlFor={`${uid}-name`}><input id={`${uid}-name`} name="name" required placeholder="Starter" className={inputClass} /></Field>
            <Field label="Credits" htmlFor={`${uid}-credits`}><input id={`${uid}-credits`} name="credits" required inputMode="numeric" placeholder="10" className={inputClass} /></Field>
            <Field label="Price" htmlFor={`${uid}-price`}><MoneyInput id={`${uid}-price`} name="price" defaultValue="" symbol={symbol} /></Field>
          </FormGrid>
          {state?.error ? <p role="alert" className="mt-4 text-[0.8125rem] text-danger-ink">{state.error}</p> : null}
          <FormActions>
            {state?.done ? <p role="status" className="text-[0.8125rem] text-success-ink">{state.done}</p> : null}
            <button type="submit" disabled={pending} className={buttonStyles("primary", "md", "ml-auto")}>Add credit pack</button>
          </FormActions>
        </CardBody>
      </Card>
    </form>
  );
}

/** Every credit pack, each one a closed card that opens to its form. Drag the handle to put packs in order. */
export function PackList({ packs }: { packs: PackRow[] }) {
  return (
    <SortableList items={packs} getLabel={(p) => p.name} onReorder={reorderPacksAction} className="space-y-6">
      {(pack, { handle }) => <PackEditor pack={pack} handle={handle} />}
    </SortableList>
  );
}

function PackEditor({ pack, handle }: { pack: PackRow; handle: React.ReactNode }) {
  const [state, action, pending] = useActionState<CreditState, FormData>(savePackAction.bind(null, pack.id), undefined);
  const uid = useId();
  return (
    <Collapsible leading={handle} title={pack.name} subtitle={pack.summary}>
      <form action={action}>
        <div className="p-6">
          <FormGrid>
            <Field label="Name" htmlFor={`${uid}-name`}><input id={`${uid}-name`} name="name" defaultValue={pack.name} className={inputClass} /></Field>
            <Field label="Credits" htmlFor={`${uid}-credits`}><input id={`${uid}-credits`} name="credits" defaultValue={pack.credits} inputMode="numeric" className={inputClass} /></Field>
            <Field label="Price" htmlFor={`${uid}-price`} hint={pack.currencyNote || undefined}><MoneyInput id={`${uid}-price`} name="price" defaultValue={pack.price} symbol={pack.symbol} /></Field>
          </FormGrid>
          {state?.error ? <p role="alert" className="mt-4 text-[0.8125rem] text-danger-ink">{state.error}</p> : null}
          <FormActions>
            <ConfirmDelete name={pack.name} label="Delete pack" size="md" onDelete={deletePackAction.bind(null, pack.id)} />
            {state?.done ? <p role="status" className="text-[0.8125rem] text-success-ink">{state.done}</p> : null}
            <button type="submit" disabled={pending} className={buttonStyles("primary", "md", "ml-auto")}>Save credit pack</button>
          </FormActions>
        </div>
      </form>
    </Collapsible>
  );
}

export function ManualInstructionsForm({ value }: { value: string }) {
  const [state, action, pending] = useActionState<CreditState, FormData>(saveManualInstructionsAction, undefined);
  const uid = useId();
  return (
    <form action={action}>
      <Card>
        <CardHeader title="Payment instructions" subtitle="Shown to a customer who pays by bank transfer." />
        <CardBody className="pt-0">
          <FormGrid>
            <Field wide label="Instructions" htmlFor={`${uid}-manual`}>
              <textarea id={`${uid}-manual`} name="manualInstructions" defaultValue={value} rows={3} className={inputClass} />
            </Field>
          </FormGrid>
          <FormActions>
            {state?.done ? <p role="status" className="text-[0.8125rem] text-success-ink">{state.done}</p> : null}
            <button type="submit" disabled={pending} className={buttonStyles("primary", "md", "ml-auto")}>Save instructions</button>
          </FormActions>
        </CardBody>
      </Card>
    </form>
  );
}
