import Link from "next/link";
import type { AnchorHTMLAttributes, ButtonHTMLAttributes } from "react";

type Variant = "primary" | "secondary" | "ghost" | "danger";
type Size = "sm" | "md";

const BASE =
  "inline-flex items-center justify-center gap-2 rounded-md font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-50 motion-reduce:transition-none";

const VARIANTS: Record<Variant, string> = {
  primary: "bg-primary text-primary-fg hover:bg-(--accent-hover)",
  secondary: "border border-line bg-card text-ink hover:bg-shell",
  ghost: "text-primary hover:bg-primary/10",
  danger: "bg-danger text-white hover:opacity-90",
};

const SIZES: Record<Size, string> = {
  sm: "px-3 py-1.5 text-xs",
  md: "px-4 py-2 text-sm",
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
