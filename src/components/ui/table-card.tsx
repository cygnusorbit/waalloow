import Link from "next/link";
import type { ReactNode } from "react";
import { Card, CardHeader } from "@/components/ui/card";
import { Icon } from "@/components/ui/icons";

/**
 * A card that holds a data table: header with title and actions, optional filters under the title, an optional toolbar row,
 * the table, an optional footer.
 */
export function TableCard({ title, subtitle, actions, filters, toolbar, footer, children }: { title?: ReactNode; subtitle?: ReactNode; actions?: ReactNode; filters?: ReactNode; toolbar?: ReactNode; footer?: ReactNode; children: ReactNode }) {
  return (
    <Card className="overflow-hidden">
      {title !== undefined || actions ? <CardHeader title={title ?? ""} subtitle={subtitle} actions={actions} /> : null}
      {filters ? <div className="px-6 pb-6">{filters}</div> : null}
      {toolbar ? <div className={`flex flex-wrap items-center justify-between gap-3 px-6 py-4${title !== undefined || actions || filters ? " border-t border-line" : ""}`}>{toolbar}</div> : null}
      <div className="table-scroll overflow-x-auto border-t border-line">{children}</div>
      {footer ? <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-6 py-4 text-[0.9375rem] text-muted">{footer}</div> : null}
    </Card>
  );
}

const PAGE = "flex h-8.5 min-w-8.5 items-center justify-center rounded-full px-2 text-[0.9375rem] transition-colors motion-reduce:transition-none";
const EDGE = "text-muted hover:bg-primary/10";
const OFF = "pointer-events-none text-faint opacity-60";

/**
 * Round page buttons. hrefFor builds the address of a page, so it works for server pages that read ?page=.
 * With arrows, a first / previous button comes before the numbers and a next / last button after them.
 */
export function Pagination({ page, pages, hrefFor, label = "Pages", arrows = false }: { page: number; pages: number; hrefFor: (page: number) => string; label?: string; arrows?: boolean }) {
  if (pages <= 1) return null;
  const list = Array.from({ length: pages }, (_, i) => i + 1).filter((p) => p === 1 || p === pages || Math.abs(p - page) <= 1);
  const edge = (to: number, name: string, off: boolean, icon: ReactNode) =>
    off ? <span aria-hidden="true" className={`${PAGE} ${OFF}`}>{icon}</span> : <Link href={hrefFor(to)} aria-label={name} className={`${PAGE} ${EDGE}`}>{icon}</Link>;
  const flip = <Icon name="chevron" className="h-4.5 w-4.5 rotate-180" />;
  const step = <Icon name="chevron" className="h-4.5 w-4.5" />;
  const flip2 = (<span className="flex"><Icon name="chevron" className="-me-2 h-4.5 w-4.5 rotate-180" /><Icon name="chevron" className="h-4.5 w-4.5 rotate-180" /></span>);
  const step2 = (<span className="flex"><Icon name="chevron" className="-me-2 h-4.5 w-4.5" /><Icon name="chevron" className="h-4.5 w-4.5" /></span>);
  return (
    <nav aria-label={label} className="flex items-center gap-1">
      {arrows ? <>{edge(1, "First page", page === 1, flip2)}{edge(page - 1, "Previous page", page === 1, flip)}</> : null}
      {list.map((p, i) => (
        <span key={p} className="flex items-center gap-1">
          {i > 0 && p - list[i - 1] > 1 ? <span aria-hidden="true" className="px-1 text-faint">…</span> : null}
          <Link href={hrefFor(p)} aria-current={p === page ? "page" : undefined} className={`${PAGE} ${p === page ? "bg-primary text-primary-fg" : "text-ink hover:bg-primary/10"}`}>{p}</Link>
        </span>
      ))}
      {arrows ? <>{edge(page + 1, "Next page", page === pages, step)}{edge(pages, "Last page", page === pages, step2)}</> : null}
    </nav>
  );
}
