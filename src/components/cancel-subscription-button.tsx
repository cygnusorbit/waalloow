"use client";
import { cancelSubscriptionAction } from "@/core/subscriptions/actions";

export function CancelSubscriptionButton({ id, label }: { id: string; label: string }) {
  return (
    <button type="button" onClick={() => { if (window.confirm(`Cancel ${label}'s plan? They go back to the free plan.`)) void cancelSubscriptionAction(id); }} className="rounded border border-neutral-300 px-2 py-1 text-xs hover:bg-neutral-100">
      Cancel
    </button>
  );
}
