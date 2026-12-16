import type { HTMLAttributes, ReactNode } from "react";

/** A white rounded panel with a soft shadow. */
export function Card({ className = "", ...rest }: HTMLAttributes<HTMLDivElement>) {
  return <div className={`rounded-md bg-card shadow-card ${className}`.trim()} {...rest} />;
}

/** Card header: 24 px padding, 18 px title, actions on the far side. */
export function CardHeader({ title, subtitle, actions }: { title: ReactNode; subtitle?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 p-6">
      <div className="min-w-0">
        <h2 className="text-lg/6.5 font-medium text-ink">{title}</h2>
        {subtitle ? <p className="mt-0.5 text-[0.8125rem] text-muted">{subtitle}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-3">{actions}</div> : null}
    </div>
  );
}

/** Card body: 24 px padding. Pass flush to drop it (a table fills the card edge to edge). */
export function CardBody({ flush = false, className = "", ...rest }: HTMLAttributes<HTMLDivElement> & { flush?: boolean }) {
  return <div className={`${flush ? "" : "p-6"} ${className}`.trim()} {...rest} />;
}
