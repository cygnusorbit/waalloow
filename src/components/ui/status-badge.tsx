import { Badge, type BadgeTone } from "@/components/ui/badge";

/** Colour for common status words. Unknown words stay neutral, so a new status never breaks a page. */
const TONES: Record<string, BadgeTone> = {
  paid: "success", active: "success", on: "success", subscribed: "success", done: "success", ok: "success", delivered: "success",
  pending: "warning", queued: "warning", past_due: "warning",
  running: "info", refunded: "info",
  failed: "danger", suspended: "danger", revoked: "danger",
  unsubscribed: "neutral", void: "neutral", cancelled: "neutral", off: "neutral",
};

/** A status as a tinted badge. label overrides the visible words; status picks the colour. */
export function StatusBadge({ status, label }: { status: string; label?: string }) {
  return <Badge tone={TONES[status.toLowerCase().replace(/ /g, "_")] ?? "neutral"}>{label ?? status}</Badge>;
}
