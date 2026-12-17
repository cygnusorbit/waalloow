"use client";
import { useId, useState, type ReactNode } from "react";
import { Card } from "@/components/ui/card";
import { Icon } from "@/components/ui/icons";

/**
 * A card whose body opens and closes. The title row is one button (aria-expanded), so it works with the keyboard and screen readers.
 * The body stays in the page while closed, so a form inside keeps what was typed. leading holds a drag handle when the card is in a sortable list.
 */
export function Collapsible({ title, subtitle, leading, defaultOpen = false, children }: { title: ReactNode; subtitle?: ReactNode; leading?: ReactNode; defaultOpen?: boolean; children: ReactNode }) {
  const [open, setOpen] = useState(defaultOpen);
  const bodyId = useId();
  return (
    <Card>
      <div className="flex items-center gap-2 px-4 py-4 sm:px-6">
        {leading}
        <h2 className="min-w-0 flex-1">
          <button
            type="button"
            aria-expanded={open}
            aria-controls={bodyId}
            onClick={() => setOpen((o) => !o)}
            className="flex w-full items-center gap-3 rounded-md text-start focus-visible:outline-2 focus-visible:outline-primary"
          >
            <span className="min-w-0 flex-1">
              <span className="block text-lg/6.5 font-medium text-ink">{title}</span>
              {subtitle ? <span className="mt-0.5 block text-[0.8125rem] font-normal text-muted">{subtitle}</span> : null}
            </span>
            <Icon name="chevron" className={`h-5 w-5 shrink-0 text-muted transition-transform motion-reduce:transition-none ${open ? "rotate-90" : ""}`} />
          </button>
        </h2>
      </div>
      <div id={bodyId} hidden={!open} className="border-t border-line">
        {children}
      </div>
    </Card>
  );
}
