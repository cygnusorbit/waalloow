"use client";
import { useState } from "react";
import { buttonStyles } from "./button";

/**
 * "Delete selected" and "Clear selection" for a table whose row boxes (name="id") belong to the form with this id.
 * Delete asks a second time, with the number selected. The form is rendered here, so the row boxes join it by their form attribute.
 */
export function BulkDelete({ formId, action, noun }: { formId: string; action: (form: FormData) => Promise<void>; noun: string }) {
  const [step, setStep] = useState<"idle" | "asking">("idle");
  const [count, setCount] = useState(0);
  const [note, setNote] = useState("");
  const rowBoxes = () => [...document.querySelectorAll<HTMLInputElement>(`input[type="checkbox"][name="id"][form="${formId}"]`)];
  const ask = () => {
    const n = rowBoxes().filter((b) => b.checked).length;
    if (n === 0) return setNote(`Tick at least one ${noun} first.`);
    setNote("");
    setCount(n);
    setStep("asking");
  };
  const clear = () => {
    rowBoxes().forEach((b) => { b.checked = false; });
    document.querySelectorAll<HTMLInputElement>('table input[type="checkbox"]:not([name])').forEach((b) => { b.checked = false; });
    setNote("");
    setStep("idle");
  };
  return (
    <form id={formId} action={action} onSubmit={() => setTimeout(() => setStep("idle"), 0)} className="flex flex-wrap items-center gap-2">
      {step === "idle" ? (
        <>
          <button type="button" onClick={ask} className={buttonStyles("dangerOutline", "md")}>Delete selected</button>
          <button type="button" onClick={clear} className={buttonStyles("secondary", "md")}>Clear selection</button>
        </>
      ) : (
        <>
          <span role="alert" className="text-[0.8125rem] text-ink">Delete {count} selected {count === 1 ? noun : `${noun}s`}? This cannot be undone.</span>
          <button type="submit" className={buttonStyles("danger", "md")}>Yes, delete</button>
          <button type="button" onClick={() => setStep("idle")} className={buttonStyles("secondary", "md")}>Keep them</button>
        </>
      )}
      {note ? <span role="status" className="text-[0.8125rem] text-muted">{note}</span> : null}
    </form>
  );
}
