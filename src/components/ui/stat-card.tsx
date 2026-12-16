import { Icon, type IconName } from "@/components/ui/icons";

export type StatTone = "primary" | "success" | "warning" | "danger" | "info";

const TILES: Record<StatTone, string> = {
  primary: "bg-primary/10 text-primary",
  success: "bg-success/15 text-success-ink",
  warning: "bg-warning/20 text-warning-ink",
  danger: "bg-danger/15 text-danger-ink",
  info: "bg-info/15 text-info-ink",
};

/** A number with a label and a tinted icon tile. Use inside a <dl>. */
export function StatCard({ label, value, note, icon, tone = "primary" }: { label: string; value: string; note?: string; icon: IconName; tone?: StatTone }) {
  return (
    <div className="rounded-lg bg-card p-5 shadow-card">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <dt className="text-sm text-muted">{label}</dt>
          <dd className="mt-1 break-words text-2xl font-semibold text-ink">{value}</dd>
        </div>
        <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-md ${TILES[tone]}`}>
          <Icon name={icon} />
        </span>
      </div>
      {note ? <p className="mt-3 text-xs text-muted">{note}</p> : null}
    </div>
  );
}
