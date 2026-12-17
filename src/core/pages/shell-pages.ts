/** The two builder pages that make the site header and footer, and the starting content that matches the built-in ones. Client-safe: no database. */
export const SHELL_SLUGS = { header: "site-header", footer: "site-footer" } as const;

/** These pages exist only to be the header and footer: they are never shown at their own address. */
export const isShellSlug = (slug: string): boolean => slug === SHELL_SLUGS.header || slug === SHELL_SLUGS.footer;

/** The page content to use for the header or footer, or null (use the built-in one) when the page has no blocks. */
export const shellContent = (data: unknown): { content: unknown[] } | null => {
  const content = (data as { content?: unknown } | null | undefined)?.content;
  return Array.isArray(content) && content.length > 0 ? (data as { content: unknown[] }) : null;
};

export type BarLinkProps = { label: string; href: string };

export const defaultHeader = () => ({
  brandText: "",
  links: [
    { label: "Pricing", href: "/pricing" },
    { label: "Free backgrounds", href: "/free-backgrounds" },
    { label: "Log in", href: "/login" },
  ] as BarLinkProps[],
  buttonLabel: "Get a free sample",
  buttonHref: "/signup",
});

export const defaultFooter = (privacyUrl = "", termsUrl = "") => ({
  copyright: "",
  links: [
    { label: "Pricing", href: "/pricing" },
    { label: "Free backgrounds", href: "/free-backgrounds" },
    { label: "Log in", href: "/login" },
    { label: "Privacy policy", href: privacyUrl || "/privacy" },
    { label: "Terms", href: termsUrl || "/terms" },
    { label: "Cookie policy", href: "/cookies" },
    { label: "Generated content terms", href: "/generated-content-terms" },
  ] as BarLinkProps[],
  showContact: "yes" as "yes" | "no",
});
