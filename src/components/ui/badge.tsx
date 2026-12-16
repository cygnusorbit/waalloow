import type { ReactNode } from "react";

export type BadgeTone = "neutral" | "primary" | "success" | "warning" | "danger" | "info";

/** A tinted label: the tone at 16 % behind darker text of the same tone, so it stays readable. */
const TONES: Record<BadgeTone, string> = {
  neutral: "bg-ink/10 text-muted",
  primary: "bg-primary/16 text-primary",
  success: "bg-success/16 text-success-ink",
  warning: "bg-warning/16 text-warning-ink",
  danger: "bg-danger/16 text-danger-ink",
  info: "bg-info/16 text-info-ink",
};

export function Badge({ tone = "neutral", children }: { tone?: BadgeTone; children: ReactNode }) {
  return <span className={`inline-flex items-center rounded-sm px-2.5 py-[5.5px] text-[0.8125rem] font-medium leading-none ${TONES[tone]}`}>{children}</span>;
}
