"use client";
import { useActionState } from "react";
import {
  chooseWinnerAction, createInboundSecretAction, createRuleAction, removeRuleAction, saveAlertsAction, saveFunnelAction, setRuleEnabledAction, type EngageState,
} from "@/core/engage/stage5-actions";
import { buttonClass, inputClass } from "./auth-form-styles";
import { Form, Messages, RowForm, ShownOnce } from "./ops-forms";

const select = `${inputClass} mt-1`;

export function RuleForm({ audiences, triggers }: { audiences: [string, string][]; triggers: [string, string][] }) {
  const [state, run, pending] = useActionState<EngageState, FormData>(createRuleAction, undefined);
  return (
    <form key={state?.saved ? "saved" : "new"} action={run} className="max-w-xl space-y-4">
      <label className="block text-sm font-medium">Rule name<input name="name" maxLength={80} autoComplete="off" className={`${inputClass} mt-1`} /></label>
      <div className="grid grid-cols-2 gap-4">
        <label className="block text-sm font-medium">Who sees it<select name="audience" defaultValue="free" className={select}>{audiences.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
        <label className="block text-sm font-medium">When it shows<select name="trigger" defaultValue="always" className={select}>{triggers.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
      </div>
      <label className="block text-sm font-medium">
        Number for the trigger
        <input name="triggerValue" inputMode="numeric" defaultValue="0" autoComplete="off" className={`${inputClass} mt-1`} />
        <span className="mt-1 block text-xs font-normal text-neutral-600">Credits are low: credits at or under this number. New account: account age in days. Not used for Always.</span>
      </label>
      <label className="block text-sm font-medium">
        Show again after (hours)
        <input name="frequencyHours" inputMode="numeric" defaultValue="24" autoComplete="off" className={`${inputClass} mt-1`} />
        <span className="mt-1 block text-xs font-normal text-neutral-600">After a person closes the banner it stays hidden for this long.</span>
      </label>
      <div className="grid grid-cols-2 gap-4">
        <label className="block text-sm font-medium">First day (optional)<input name="startsAt" type="date" className={`${inputClass} mt-1`} /></label>
        <label className="block text-sm font-medium">Last day (optional)<input name="endsAt" type="date" className={`${inputClass} mt-1`} /></label>
      </div>
      {[1, 2, 3, 4].map((n) => (
        <fieldset key={n} className="space-y-2 rounded border border-neutral-200 p-3">
          <legend className="px-1 text-sm font-medium">{n === 1 ? "Message A" : `Message ${"ABCD"[n - 1]} (optional, makes an A/B test)`}</legend>
          <label className="block text-sm">Text<input name={`text${n}`} maxLength={200} autoComplete="off" className={`${inputClass} mt-1`} /></label>
          <div className="grid grid-cols-2 gap-3">
            <label className="block text-sm">Button label<input name={`cta${n}`} maxLength={40} autoComplete="off" className={`${inputClass} mt-1`} /></label>
            <label className="block text-sm">Button link<input name={`href${n}`} autoComplete="off" placeholder="/app/plan" className={`${inputClass} mt-1`} /></label>
          </div>
        </fieldset>
      ))}
      <Messages state={state} savedText="Rule added. It is off until you turn it on." />
      <button type="submit" disabled={pending} className={`${buttonClass} w-auto`}>Add rule</button>
    </form>
  );
}

export const RuleSwitch = ({ id, enabled }: { id: string; enabled: boolean }) => <RowForm action={setRuleEnabledAction.bind(null, id, !enabled)} fields={{ id }} label={enabled ? "Turn off" : "Turn on"} />;
export const RuleRemove = ({ id }: { id: string }) => <RowForm action={removeRuleAction.bind(null, id)} fields={{ id }} label="Remove" danger />;
export const KeepVariant = ({ id, variantKey }: { id: string; variantKey: string }) => <RowForm action={chooseWinnerAction.bind(null, id, variantKey)} fields={{ id }} label="Keep this message" />;

export function FunnelForm({ rows }: { rows: { key: string; label: string; value: string }[] }) {
  return (
    <Form action={saveFunnelAction} formKey={JSON.stringify(rows)}>
      {rows.map((r) => (
        <label key={r.key} className="block text-sm font-medium">
          {r.label}
          <input name={r.key} defaultValue={r.value} autoComplete="off" placeholder="Leave empty for the normal page" className={`${inputClass} mt-1`} />
        </label>
      ))}
      <p className="text-xs text-neutral-600">Use https://… for another site, or a path such as /app/plan for a page on this site.</p>
    </Form>
  );
}

export function AlertsForm({ values }: { values: { aiBudgetPercent: number; failedWebhooks: number; failedJobs: number; failedAiCalls: number } }) {
  const f = (name: string, label: string, v: number) => (
    <label className="block text-sm font-medium">{label}<input name={name} inputMode="numeric" defaultValue={String(v)} autoComplete="off" className={`${inputClass} mt-1`} /></label>
  );
  return (
    <Form action={saveAlertsAction} formKey={JSON.stringify(values)}>
      {f("aiBudgetPercent", "AI budget used (%)", values.aiBudgetPercent)}
      {f("failedWebhooks", "Failed webhook deliveries", values.failedWebhooks)}
      {f("failedJobs", "Failed jobs", values.failedJobs)}
      {f("failedAiCalls", "Failed AI calls in 24 hours", values.failedAiCalls)}
      <p className="text-xs text-neutral-600">An alert shows when the number reaches the value. 0 switches that alert off.</p>
    </Form>
  );
}

export function InboundSecretForm({ hasSecret }: { hasSecret: boolean }) {
  const [state, run, pending] = useActionState<EngageState, FormData>(createInboundSecretAction, undefined);
  return (
    <form action={run} className="max-w-xl space-y-3">
      <Messages state={state} savedText="Signing secret made." />
      {state?.secret ? <ShownOnce label="Signing secret" value={state.secret} /> : null}
      <button type="submit" disabled={pending} className={`${buttonClass} w-auto`}>{hasSecret ? "Make a new signing secret" : "Make signing secret"}</button>
    </form>
  );
}
