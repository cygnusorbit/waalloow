import type { HTMLAttributes } from "react";

export type BannerTone = "info" | "success" | "warning" | "danger";

const TONES: Record<BannerTone, string> = {
  info: "border-info/16 bg-info/16",
  success: "border-success/16 bg-success/16",
  warning: "border-warning/16 bg-warning/16",
  danger: "border-danger/16 bg-danger/16",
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
    <div className={`flex items-center gap-3 rounded-md border px-3.75 py-2.75 text-[0.9375rem] leading-[1.375rem] text-ink ${TONES[tone]} ${className}`.trim()} {...rest}>
      <span aria-hidden="true" className={`h-2 w-2 shrink-0 rounded-full ${DOTS[tone]}`} />
      <div className="flex flex-1 flex-wrap items-center gap-x-3 gap-y-1">{children}</div>
    </div>
  );
}
