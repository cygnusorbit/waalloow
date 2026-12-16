import Link from "next/link";
import type { ReactNode } from "react";
import { Card, CardHeader } from "@/components/ui/card";

/** A card that holds a data table: header with title and actions, an optional search row, the table, an optional footer. */
export function TableCard({ title, subtitle, actions, toolbar, footer, children }: { title: ReactNode; subtitle?: ReactNode; actions?: ReactNode; toolbar?: ReactNode; footer?: ReactNode; children: ReactNode }) {
  return (
    <Card className="overflow-hidden">
      <CardHeader title={title} subtitle={subtitle} actions={actions} />
      {toolbar ? <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-6 py-4">{toolbar}</div> : null}
      <div className="table-scroll overflow-x-auto border-t border-line">{children}</div>
      {footer ? <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-6 py-4 text-[0.9375rem] text-muted">{footer}</div> : null}
    </Card>
  );
}

const PAGE = "flex h-8.5 min-w-8.5 items-center justify-center rounded-full px-2 text-[0.9375rem] transition-colors motion-reduce:transition-none";

/** Round page buttons. hrefFor builds the address of a page, so it works for server pages that read ?page=. */
export function Pagination({ page, pages, hrefFor, label = "Pages" }: { page: number; pages: number; hrefFor: (page: number) => string; label?: string }) {
  if (pages <= 1) return null;
  const list = Array.from({ length: pages }, (_, i) => i + 1).filter((p) => p === 1 || p === pages || Math.abs(p - page) <= 1);
  return (
    <nav aria-label={label} className="flex items-center gap-1">
      {list.map((p, i) => (
        <span key={p} className="flex items-center gap-1">
          {i > 0 && p - list[i - 1] > 1 ? <span aria-hidden="true" className="px-1 text-faint">…</span> : null}
          <Link href={hrefFor(p)} aria-current={p === page ? "page" : undefined} className={`${PAGE} ${p === page ? "bg-primary text-primary-fg" : "text-ink hover:bg-primary/10"}`}>{p}</Link>
        </span>
      ))}
    </nav>
  );
}
