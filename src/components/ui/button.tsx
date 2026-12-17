import Link from "next/link";
import type { AnchorHTMLAttributes, ButtonHTMLAttributes } from "react";

type Variant = "primary" | "secondary" | "ghost" | "danger" | "dangerOutline";
type Size = "sm" | "md";

const BASE =
  "inline-flex items-center justify-center gap-2 font-medium leading-[1.375] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-50 motion-reduce:transition-none";

const VARIANTS: Record<Variant, string> = {
  primary: "bg-primary text-primary-fg shadow-[0_2px_6px_0_color-mix(in_srgb,var(--accent)_30%,transparent)] hover:bg-(--accent-hover)",
  secondary: "border border-(--line-strong) bg-transparent text-muted hover:bg-shell",
  ghost: "text-primary hover:bg-primary/10",
  dangerOutline: "border border-danger bg-transparent text-danger-ink hover:bg-danger/10",
  danger: "bg-danger text-(--on-solid) shadow-[0_2px_6px_0_color-mix(in_srgb,var(--danger)_30%,transparent)] hover:opacity-90",
};

/** Measured on the reference: normal 38 px high with 6 px corners and 15 px text; small 13 px text with 4 px corners. */
const SIZES: Record<Size, string> = {
  sm: "rounded-sm px-3.5 py-[5px] text-[0.8125rem]",
  md: "h-9.5 rounded-md px-5 text-[0.9375rem]",
};

/** The class string for a button look, for places that need a plain element (a form button, a link). */
export const buttonStyles = (variant: Variant = "primary", size: Size = "md", className = "") =>
  `${BASE} ${VARIANTS[variant]} ${SIZES[size]} ${className}`.trim();

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: Size };

export function Button({ variant, size, className, type = "button", ...rest }: ButtonProps) {
  return <button type={type} className={buttonStyles(variant, size, className)} {...rest} />;
}

type ButtonLinkProps = Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "href"> & { href: string; variant?: Variant; size?: Size };

export function ButtonLink({ href, variant, size, className, ...rest }: ButtonLinkProps) {
  return <Link href={href} className={buttonStyles(variant, size, className)} {...rest} />;
}
