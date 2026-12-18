"use client";
import { useState, useTransition } from "react";
import { buttonStyles } from "@/components/ui/button";
import { cancelSubscriptionAction } from "@/core/subscriptions/actions";

/** Cancel with a second step inside the page (the first click asks, the second one cancels), like the Delete buttons; no browser pop-up. */
export function CancelSubscriptionButton({ id, label }: { id: string; label: string }) {
  const [asking, setAsking] = useState(false);
  const [pending, start] = useTransition();
  if (!asking) {
    return (
      <button type="button" onClick={() => setAsking(true)} className="rounded border border-neutral-300 px-2 py-1 text-xs hover:bg-neutral-100">
        Cancel
      </button>
    );
  }
  return (
    <span className="inline-flex max-w-xs flex-col gap-1 text-[0.8125rem]" aria-busy={pending}>
      <span>Cancel {label}&apos;s plan? They go back to the free plan.</span>
      <span className="inline-flex gap-1">
        <button type="button" className={buttonStyles("dangerOutline", "sm")} onClick={() => { if (!pending) start(async () => { await cancelSubscriptionAction(id); setAsking(false); }); }}>{pending ? "Working..." : "Yes, cancel"}</button>
        <button type="button" className={buttonStyles("secondary", "sm")} onClick={() => setAsking(false)}>Keep it</button>
      </span>
    </span>
  );
}
