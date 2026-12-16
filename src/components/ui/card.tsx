import type { HTMLAttributes } from "react";

/** A white rounded panel with a soft shadow. */
export function Card({ className = "", ...rest }: HTMLAttributes<HTMLDivElement>) {
  return <div className={`rounded-lg bg-card shadow-card ${className}`.trim()} {...rest} />;
}
