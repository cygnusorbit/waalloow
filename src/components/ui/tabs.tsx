import Link from "next/link";

export type TabItem = { label: string; href: string; active?: boolean };

/** Pill tabs that are links, so each tab is its own address and works without scripts. */
export function Tabs({ items, label = "Sections" }: { items: TabItem[]; label?: string }) {
  return (
    <nav aria-label={label} className="flex flex-wrap gap-2">
      {items.map((t) => (
        <Link key={t.href} href={t.href} aria-current={t.active ? "page" : undefined} className={`inline-flex h-9.5 items-center rounded-md px-5 text-[0.9375rem] font-medium transition-colors motion-reduce:transition-none ${t.active ? "bg-primary text-primary-fg shadow-[0_2px_6px_0_color-mix(in_srgb,var(--accent)_30%,transparent)]" : "text-muted hover:bg-primary/10 hover:text-primary"}`}>{t.label}</Link>
      ))}
    </nav>
  );
}
