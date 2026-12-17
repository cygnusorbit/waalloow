"use client";
import { useState, useTransition } from "react";
import { buttonStyles } from "@/components/ui/button";
import { Icon } from "@/components/ui/icons";

/** What a delete action gives back: nothing when it worked, or the reason. canForce means it was refused but can be done on purpose with onForce. */
export type DeleteState = { error?: string; canForce?: boolean } | undefined;

/**
 * A Delete button with a second step: the first click asks, the second one deletes. A refusal (something still uses it) shows its reason.
 * warning adds one sentence to the question, for what else goes with it. onDelete is a server action with the id already bound.
 * When the refusal can be overridden (canForce) and onForce is given, a third step offers "Delete anyway" with forceWarning saying what happens.
 */
export function ConfirmDelete({ name, onDelete, onForce, forceWarning, confirmText, label = "Delete", size = "sm", warning, icon = false }: {
  name: string;
  onDelete: () => Promise<DeleteState>;
  onForce?: () => Promise<DeleteState>;
  forceWarning?: string;
  /** When set, "Delete anyway" stays off until this exact text is typed (for example the name of what is deleted). */
  confirmText?: string;
  label?: string;
  size?: "sm" | "md";
  warning?: string;
  /** Show only a bin icon (the label stays as its name for screen readers and the hover hint). */
  icon?: boolean;
}) {
  const [step, setStep] = useState<"idle" | "asking" | "force">("idle");
  const [error, setError] = useState("");
  const [typed, setTyped] = useState("");
  const [pending, start] = useTransition();
  const finish = (r: DeleteState) => {
    setError(r?.error ?? "");
    setStep("idle");
  };
  const remove = () =>
    start(async () => {
      const r = await onDelete();
      if (r?.canForce && onForce) {
        setError(r.error ?? "");
        setTyped("");
        setStep("force");
      } else finish(r);
    });
  const force = () =>
    start(async () => {
      finish(await onForce?.());
    });
  if (step === "idle") {
    return (
      <span className="inline-flex flex-col gap-1">
        {icon ? (
          <button type="button" aria-label={`${label} ${name}`} title={label} onClick={() => { setError(""); setStep("asking"); }} className="inline-flex h-8 w-8 items-center justify-center rounded-md text-muted transition-colors hover:bg-danger/10 hover:text-danger-ink focus-visible:outline-2 focus-visible:outline-danger motion-reduce:transition-none"><Icon name="trash" /></button>
        ) : (
          <button type="button" onClick={() => { setError(""); setStep("asking"); }} className={buttonStyles("dangerOutline", size)}>{label}</button>
        )}
        {error ? <span role="alert" className="max-w-xs text-[0.8125rem] text-danger-ink">{error}</span> : null}
      </span>
    );
  }
  return (
    <span role="group" aria-label={`Delete ${name}`} className="inline-flex flex-wrap items-center gap-2">
      {step === "asking" ? (
        <>
          <span className="text-[0.8125rem] text-ink">Delete {name}? This cannot be undone.{warning ? ` ${warning}` : ""}</span>
          <button type="button" disabled={pending} onClick={remove} className={buttonStyles("danger", size)}>Yes, delete</button>
        </>
      ) : (
        <>
          <span role="alert" className="text-[0.8125rem] text-ink">{error} Delete it anyway?{forceWarning ? ` ${forceWarning}` : ""}</span>
          {confirmText ? <input type="text" value={typed} onChange={(e) => setTyped(e.target.value)} aria-label={`Type ${confirmText} to confirm`} placeholder={`Type ${confirmText}`} className="h-9 w-40 rounded-md border border-line bg-card px-3 text-[0.9375rem] text-ink" /> : null}
          <button type="button" disabled={pending || (confirmText !== undefined && typed !== confirmText)} onClick={force} className={buttonStyles("danger", size)}>Delete anyway</button>
        </>
      )}
      <button type="button" disabled={pending} onClick={() => setStep("idle")} className={buttonStyles("secondary", size)}>Keep it</button>
    </span>
  );
}
