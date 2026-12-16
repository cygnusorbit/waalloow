import type { HTMLAttributes } from "react";

export type BannerTone = "info" | "success" | "warning" | "danger";

const TONES: Record<BannerTone, string> = {
  info: "border-info/40 bg-info/10",
  success: "border-success/40 bg-success/10",
  warning: "border-warning/50 bg-warning/10",
  danger: "border-danger/40 bg-danger/10",
};

const DOTS: Record<BannerTone, string> = {
  info: "bg-info",
  success: "bg-success",
  warning: "bg-warning",
  danger: "bg-danger",
};

/** One strip for every notice: the tone sets the colour, the caller sets the role (alert or note). */
export function Banner({ tone = "info", className = "", children, ...rest }: HTMLAttributes<HTMLDivElement> & { tone?: BannerTone }) {
  return (
    <div className={`flex items-center gap-3 rounded-lg border px-4 py-3 text-sm text-ink ${TONES[tone]} ${className}`.trim()} {...rest}>
      <span aria-hidden="true" className={`h-2 w-2 shrink-0 rounded-full ${DOTS[tone]}`} />
      <div className="flex flex-1 flex-wrap items-center gap-x-3 gap-y-1">{children}</div>
    </div>
  );
}
