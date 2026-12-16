import type { ReactNode } from "react";

/** One labelled form row. Put the input inside; htmlFor must match its id. */
export function Field({ label, htmlFor, hint, children, wide = false }: { label: string; htmlFor: string; hint?: ReactNode; children: ReactNode; wide?: boolean }) {
  return (
    <div className={wide ? "md:col-span-2" : undefined}>
      <label htmlFor={htmlFor} className="mb-1.5 block text-[0.8125rem] font-medium text-ink">{label}</label>
      {children}
      {hint ? <p className="mt-1.5 text-[0.8125rem] text-muted">{hint}</p> : null}
    </div>
  );
}

/** Two columns from tablet width, one on a phone; 24 px gaps like the reference form layouts. */
export function FormGrid({ children }: { children: ReactNode }) {
  return <div className="grid gap-x-6 gap-y-5 md:grid-cols-2">{children}</div>;
}

/** The row of buttons under a form. */
export function FormActions({ children }: { children: ReactNode }) {
  return <div className="mt-6 flex flex-wrap items-center gap-3">{children}</div>;
}
