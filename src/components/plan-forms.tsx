"use client";
import { useActionState, useId, useState, type ReactNode } from "react";
import { createPlanAction, deletePlanAction, reorderPlansAction, savePlanAction, type PlanState } from "@/core/plans/actions";
import type { UnlockOption } from "@/core/modules/types";
import type { UnlockRow } from "@/core/plans/unlock-options";
import { inputClass } from "./auth-form-styles";
import { useAutoSlug } from "./use-auto-slug";
import { buttonStyles } from "./ui/button";
import { Card, CardBody, CardHeader } from "./ui/card";
import { Collapsible } from "./ui/collapsible";
import { ConfirmDelete } from "./ui/confirm-delete";
import { Field, FormActions, FormGrid } from "./ui/field";
import { MoneyInput } from "./ui/money-input";
import { SortableList } from "./ui/sortable-list";
import { StatusBadge } from "./ui/status-badge";

const STATUS_LABEL: Record<string, string> = { active: "Active", hidden: "Hidden", retired: "Retired" };

export function CreatePlanForm({ interval, title = "Add a plan", subtitle = "The key is the short name used in code and links. It fills itself from the name; change it now if you like. It cannot be changed later." }: { interval?: string; title?: string; subtitle?: string }) {
  const [state, action, pending] = useActionState<PlanState, FormData>(createPlanAction, undefined);
  const uid = useId();
  const key = useAutoSlug(64, true);
  return (
    <form action={action} onReset={key.reset}>
      <Card>
        <CardHeader title={title} subtitle={subtitle} />
        <CardBody className="pt-0">
          {interval ? <input type="hidden" name="interval" value={interval} /> : null}
          <FormGrid>
            <Field label="Name" htmlFor={`${uid}-name`}><input id={`${uid}-name`} name="name" required placeholder="Pro Plus" autoComplete="off" onChange={(e) => key.fromName(e.target.value)} className={inputClass} /></Field>
            <Field label="Key" htmlFor={`${uid}-key`}><input id={`${uid}-key`} name="key" required placeholder="pro-plus" autoComplete="off" value={key.slug} onChange={(e) => key.fromHand(e.target.value)} className={inputClass} /></Field>
          </FormGrid>
          {state?.error ? <p role="alert" className="mt-4 text-[0.8125rem] text-danger-ink">{state.error}</p> : null}
          <FormActions>
            <button type="submit" disabled={pending} className={buttonStyles("primary", "md", "ml-auto")}>Add plan</button>
          </FormActions>
        </CardBody>
      </Card>
    </form>
  );
}

/** One plan as the page hands it over. summary is the price line shown while the card is closed. */
export type PlanRow = {
  id: string;
  name: string;
  status: string;
  unlocks: UnlockRow[];
  price: string;
  symbol: string;
  summary: string;
  interval: string;
  /** Credits for any module first (module ""), then one set per module. */
  credits: { module: string; label: string; total: string; refill: string; expireDays: string }[];
  currencyNote: string;
  canDelete: boolean;
};

/** Every plan, each one a closed card that opens to its form. Drag the handle to put plans in order. */
export function PlanList({ plans, options }: { plans: PlanRow[]; options: UnlockOption[] }) {
  return (
    <SortableList items={plans} getLabel={(p) => p.name} onReorder={reorderPlansAction} className="space-y-6">
      {(plan, { handle }) => <PlanEditor plan={plan} handle={handle} options={options} />}
    </SortableList>
  );
}

/** The rows of "What this plan unlocks": a dropdown of what it can unlock, an optional limit and an optional Duration (days). */
function UnlocksField({ options, initial, uid }: { options: UnlockOption[]; initial: UnlockRow[]; uid: string }) {
  const [rows, setRows] = useState<UnlockRow[]>(initial);
  // Keys a plan already has that no module lists any more stay selectable, marked custom.
  const [known] = useState(() => new Set(options.map((o) => o.key)));
  const [extra] = useState(() => initial.filter((r) => r.key && !known.has(r.key)).map((r): UnlockOption => ({ key: r.key, label: `${r.key} (custom)`, limit: true })));
  const choices = [...options, ...extra];
  const update = (i: number, patch: Partial<UnlockRow>) => setRows((rs) => rs.map((r, j) => (j === i ? { ...r, ...patch } : r)));
  return (
    <div className="md:col-span-2">
      <p id={`${uid}-unlocks`} className="mb-1 block text-[0.8125rem] text-ink">What this plan unlocks</p>
      <input type="hidden" name="unlocks" value={JSON.stringify(rows)} />
      {rows.length === 0 ? <p className="text-[0.8125rem] text-muted">Nothing yet.</p> : (
        <div role="group" aria-labelledby={`${uid}-unlocks`} className="space-y-3">
          <div aria-hidden="true" className="hidden gap-3 text-[0.8125rem] text-muted sm:grid sm:grid-cols-[minmax(0,1fr)_7rem_8rem_5rem]">
            <span>What it unlocks</span><span>Limit</span><span>Duration (days)</span><span />
          </div>
          {rows.map((r, i) => {
            const option = choices.find((o) => o.key === r.key);
            return (
              <div key={i} className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_7rem_8rem_5rem] sm:items-center">
                <select
                  aria-label="What it unlocks"
                  value={r.key}
                  onChange={(e) => update(i, { key: e.target.value, limit: choices.find((o) => o.key === e.target.value)?.limit ? r.limit : "" })}
                  className={inputClass}
                >
                  <option value="">Choose what it unlocks</option>
                  {choices.map((o) => <option key={o.key} value={o.key} disabled={rows.some((x, j) => j !== i && x.key === o.key)}>{o.label}</option>)}
                </select>
                <input aria-label="Limit" placeholder="No limit" inputMode="numeric" value={r.limit} disabled={!option?.limit} onChange={(e) => update(i, { limit: e.target.value })} className={inputClass} />
                <input aria-label="Duration (days)" placeholder="No end" inputMode="numeric" value={r.days} onChange={(e) => update(i, { days: e.target.value })} className={inputClass} />
                <button type="button" onClick={() => setRows((rs) => rs.filter((_, j) => j !== i))} className={buttonStyles("ghost", "sm")}>Remove</button>
              </div>
            );
          })}
        </div>
      )}
      <button type="button" onClick={() => setRows((rs) => [...rs, { key: "", limit: "", days: "" }])} className={buttonStyles("secondary", "sm", "mt-3")}>Add what it unlocks</button>
      <p className="mt-1.5 text-[0.8125rem] text-muted">Limit: the most a customer gets (for example samples per day); leave empty for no limit. Duration (days): how many days after they buy it stays unlocked; leave empty for no end.</p>
    </div>
  );
}

function PlanEditor({ plan, handle, options }: { plan: PlanRow; handle: ReactNode; options: UnlockOption[] }) {
  const [state, action, pending] = useActionState<PlanState, FormData>(savePlanAction.bind(null, plan.id), undefined);
  const uid = useId();
  return (
    <Collapsible
      leading={handle}
      title={<span className="inline-flex flex-wrap items-center gap-3">{plan.name}<StatusBadge status={plan.status} label={STATUS_LABEL[plan.status] ?? plan.status} /></span>}
      subtitle={plan.summary}
    >
      <form action={action}>
        <div className="p-6">
          <FormGrid>
            <Field label="Name" htmlFor={`${uid}-name`}><input id={`${uid}-name`} name="name" defaultValue={plan.name} className={inputClass} /></Field>
            <Field label="Status" htmlFor={`${uid}-status`}>
              <select id={`${uid}-status`} name="status" defaultValue={plan.status} className={inputClass}>
                <option value="active">Active</option><option value="hidden">Hidden</option><option value="retired">Retired</option>
              </select>
            </Field>
            <Field label="Price (0 = free)" htmlFor={`${uid}-price`} hint={plan.currencyNote || undefined}>
              <MoneyInput id={`${uid}-price`} name="price" defaultValue={plan.price} symbol={plan.symbol} />
            </Field>
            <Field label="Billed" htmlFor={`${uid}-interval`}>
              <select id={`${uid}-interval`} name="interval" defaultValue={plan.interval} className={inputClass}><option value="month">Monthly</option><option value="year">Yearly</option><option value="one_time">Single Payment</option></select>
            </Field>
            {plan.credits.map((c) => {
              const suffix = c.module ? `:${c.module}` : "";
              const prefix = c.label ? `${c.label} ` : "";
              return (
                <div key={c.module || "any"} className="contents">
                  <Field label={`${prefix}total credits`.replace(/^./, (x) => x.toUpperCase())} htmlFor={`${uid}-credits${suffix}`} hint={c.module ? `Credits for ${c.label} only, used before any other credits. Leave empty for none.` : "Credits the customer gets with this plan, for any module. Leave empty for none."}>
                    <input id={`${uid}-credits${suffix}`} name={`creditsTotal${suffix}`} defaultValue={c.total} inputMode="numeric" className={inputClass} />
                  </Field>
                  <Field label={`${prefix}refill every`.replace(/^./, (x) => x.toUpperCase())} htmlFor={`${uid}-refill${suffix}`} hint="After this time the total is added again, counting from the day they get the plan.">
                    <select id={`${uid}-refill${suffix}`} name={`creditsRefill${suffix}`} defaultValue={c.refill} className={inputClass}>
                      <option value="never">Never</option><option value="week">Every week</option><option value="month">Every month</option><option value="year">Every year</option>
                    </select>
                  </Field>
                  <Field label={`${prefix}credits expire after (days)`.replace(/^./, (x) => x.toUpperCase())} htmlFor={`${uid}-expire${suffix}`} hint="Unused plan credits are lost after this many days. Empty = they never expire. Bought credit packs never expire.">
                    <input id={`${uid}-expire${suffix}`} name={`creditsExpire${suffix}`} defaultValue={c.expireDays} inputMode="numeric" className={inputClass} />
                  </Field>
                </div>
              );
            })}
            <UnlocksField options={options} initial={plan.unlocks} uid={uid} />
          </FormGrid>
          {state?.error ? <p role="alert" className="mt-4 text-[0.8125rem] text-danger-ink">{state.error}</p> : null}
          <FormActions>
            {plan.canDelete ? <ConfirmDelete name={plan.name} label="Delete plan" size="md" onDelete={deletePlanAction.bind(null, plan.id, false)} onForce={deletePlanAction.bind(null, plan.id, true)} forceWarning="Those customers move to the Free plan." /> : null}
            {state?.saved ? <p role="status" className="text-[0.8125rem] text-success-ink">Saved.</p> : null}
            <button type="submit" disabled={pending} className={buttonStyles("primary", "md", "ml-auto")}>Save plan</button>
          </FormActions>
        </div>
      </form>
    </Collapsible>
  );
}
