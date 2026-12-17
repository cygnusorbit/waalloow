import { Icon, type IconName } from "./icons";

export type StripItem = { label: string; value: string; icon: IconName };

/**
 * Four numbers in one card, side by side with thin dividers (the strip on top of the reference's invoice list).
 * The number is above its label and a grey icon tile sits at the right. Use StatCard for separate cards instead.
 */
export function StatStrip({ items }: { items: StripItem[] }) {
  return (
    <dl className="grid overflow-hidden rounded-md bg-card shadow-card sm:grid-cols-2 xl:grid-cols-4">
      {items.map((item, n) => (
        <div key={item.label} className={`flex items-start justify-between gap-3 border-line p-6 ${n > 0 ? "border-t xl:border-s xl:border-t-0" : ""} ${n === 1 ? "sm:border-t-0" : ""} ${n % 2 === 1 ? "sm:border-s" : ""}`}>
          <div className="flex min-w-0 flex-col">
            <dd className="order-1 break-words text-2xl font-medium text-ink">{item.value}</dd>
            <dt className="order-2 text-[0.9375rem] text-muted">{item.label}</dt>
          </div>
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-ink/10 text-ink"><Icon name={item.icon} /></span>
        </div>
      ))}
    </dl>
  );
}
