import type { ReactNode } from "react";

export type BadgeTone = "neutral" | "primary" | "success" | "warning" | "danger" | "info";

const TONES: Record<BadgeTone, string> = {
  neutral: "bg-ink/10 text-ink",
  primary: "bg-primary/15 text-primary",
  success: "bg-success/15 text-success-ink",
  warning: "bg-warning/20 text-warning-ink",
  danger: "bg-danger/15 text-danger-ink",
  info: "bg-info/15 text-info-ink",
};

export function Badge({ tone = "neutral", children }: { tone?: BadgeTone; children: ReactNode }) {
  return <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${TONES[tone]}`}>{children}</span>;
}
