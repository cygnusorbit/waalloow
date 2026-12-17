"use client";
import { useActionState, useId, useState } from "react";
import {
  chooseWinnerAction, createInboundSecretAction, createRuleAction, removeRuleAction, saveAlertsAction, saveFunnelAction, setRuleEnabledAction, type EngageState,
} from "@/core/engage/stage5-actions";
import { Form, Messages, RowForm, ShownOnce } from "./ops-forms";
import { SelectField, TextField } from "./platform-settings-forms";
import { FormGrid } from "./ui/field";
import { FormCard } from "./ui/form-card";
import { Icon } from "./ui/icons";

const NOTE = "text-[0.8125rem] text-muted md:col-span-2";
const toOptions = (pairs: [string, string][]) => pairs.map(([value, label]) => ({ value, label }));

/**
 * One message of a rule (A to D) as a box that opens and closes. The title is "Message A", and once Text is typed it follows: "Message A - <Text>".
 * The body stays in the form while closed, so a closed message is still saved.
 */
function MessageBox({ n, defaultOpen }: { n: number; defaultOpen: boolean }) {
  const [open, setOpen] = useState(defaultOpen);
  const [text, setText] = useState("");
  const bodyId = useId();
  const letter = "ABCD"[n - 1];
  return (
    <div className="rounded-md border border-line md:col-span-2">
      <button type="button" aria-expanded={open} aria-controls={bodyId} onClick={() => setOpen((o) => !o)} className="flex w-full items-center gap-3 rounded-md px-4 py-3 text-start focus-visible:outline-2 focus-visible:outline-primary">
        <span className="min-w-0 flex-1">
          <span className="flex min-w-0 items-baseline gap-1.5 text-base font-medium text-ink">
            <span className="shrink-0">Message {letter}</span>
            {text.trim() ? <><span className="shrink-0 text-muted">-</span><span className="truncate font-normal">{text.trim()}</span></> : null}
          </span>
          {n === 1 ? null : <span className="mt-0.5 block text-[0.8125rem] font-normal text-muted">Optional, makes an A/B test</span>}
        </span>
        <Icon name="chevron" className={`h-5 w-5 shrink-0 text-muted transition-transform motion-reduce:transition-none ${open ? "rotate-90" : ""}`} />
      </button>
      <div id={bodyId} hidden={!open} className="border-t border-line p-4">
        <FormGrid>
          <TextField label="Text" name={`text${n}`} wide maxLength={200} defaultValue="" value={text} onValue={setText} />
          <TextField label="Button label" name={`cta${n}`} maxLength={40} defaultValue="" />
          <TextField label="Button link" name={`href${n}`} placeholder="/app/plan" defaultValue="" />
        </FormGrid>
      </div>
    </div>
  );
}

export function RuleForm({ audiences, triggers }: { audiences: [string, string][]; triggers: [string, string][] }) {
  const [state, run, pending] = useActionState<EngageState, FormData>(createRuleAction, undefined);
  return (
    <form key={state?.saved ? "saved" : "new"} action={run}>
      <FormCard bare button="Add rule" pending={pending} messages={<Messages state={state} savedText="Rule added. It is off until you turn it on." />}>
        <TextField label="Rule name" name="name" wide maxLength={80} defaultValue="" />
        <SelectField label="Who sees it" name="audience" defaultValue="free" options={toOptions(audiences)} />
        <SelectField label="When it shows" name="trigger" defaultValue="always" options={toOptions(triggers)} />
        <TextField label="Number for the trigger" name="triggerValue" inputMode="numeric" defaultValue="0" hint="Credits are low: credits at or under this number. New account: account age in days. Not used for Always." />
        <TextField label="Show again after (hours)" name="frequencyHours" inputMode="numeric" defaultValue="24" hint="After a person closes the banner it stays hidden for this long." />
        <TextField label="First day (optional)" name="startsAt" type="date" defaultValue="" />
        <TextField label="Last day (optional)" name="endsAt" type="date" defaultValue="" />
        {[1, 2, 3, 4].map((n) => <MessageBox key={n} n={n} defaultOpen={n === 1} />)}
      </FormCard>
    </form>
  );
}

export const RuleSwitch = ({ id, enabled }: { id: string; enabled: boolean }) => <RowForm action={setRuleEnabledAction.bind(null, id, !enabled)} fields={{ id }} label={enabled ? "Turn off" : "Turn on"} />;
export const RuleRemove = ({ id }: { id: string }) => <RowForm action={removeRuleAction.bind(null, id)} fields={{ id }} label="Remove" danger />;
export const KeepVariant = ({ id, variantKey }: { id: string; variantKey: string }) => <RowForm action={chooseWinnerAction.bind(null, id, variantKey)} fields={{ id }} label="Keep this message" />;

export function FunnelForm({ rows }: { rows: { key: string; label: string; value: string }[] }) {
  return (
    <Form action={saveFunnelAction} formKey={JSON.stringify(rows)}>
      {rows.map((r) => <TextField key={r.key} label={r.label} name={r.key} defaultValue={r.value} placeholder="Leave empty for the normal page" />)}
      <p className={NOTE}>Use https://… for another site, or a path such as /app/plan for a page on this site.</p>
    </Form>
  );
}

export function AlertsForm({ values, title }: { values: { aiBudgetPercent: number; failedWebhooks: number; failedJobs: number; failedAiCalls: number }; title?: string }) {
  const f = (name: string, label: string, v: number) => <TextField key={name} label={label} name={name} inputMode="numeric" defaultValue={String(v)} />;
  return (
    <Form action={saveAlertsAction} formKey={JSON.stringify(values)} title={title}>
      {f("aiBudgetPercent", "AI budget used (%)", values.aiBudgetPercent)}
      {f("failedWebhooks", "Failed webhook deliveries", values.failedWebhooks)}
      {f("failedJobs", "Failed jobs", values.failedJobs)}
      {f("failedAiCalls", "Failed AI calls in 24 hours", values.failedAiCalls)}
      <p className={NOTE}>An alert shows when the number reaches the value. 0 switches that alert off.</p>
    </Form>
  );
}

export function InboundSecretForm({ hasSecret }: { hasSecret: boolean }) {
  const [state, run, pending] = useActionState<EngageState, FormData>(createInboundSecretAction, undefined);
  return (
    <form action={run}>
      <FormCard bare button={hasSecret ? "Make a new signing secret" : "Make signing secret"} pending={pending} messages={<Messages state={state} savedText="Signing secret made." />}>
        {state?.secret ? <ShownOnce label="Signing secret" value={state.secret} /> : null}
      </FormCard>
    </form>
  );
}
