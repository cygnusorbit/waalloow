import Link from "next/link";
import type { ReactNode } from "react";
import { safeHref } from "@/core/pages/safe";
import type { BarLinkProps } from "@/core/pages/shell-pages";
import type { ShellData } from "@/core/pages/site-data-shape";

/**
 * The site header and footer bars. The built-in header and footer and the page-builder blocks use these same two parts,
 * so a header built in the builder looks the same as the built-in one. They only show what they are given; nothing here reads the database.
 */
function BarLink({ href, className, children }: { href: string; className?: string; children: ReactNode }) {
  const h = safeHref(href);
  return h.startsWith("/") ? <Link href={h} className={className}>{children}</Link> : <a href={h} className={className}>{children}</a>;
}

export function SiteHeaderBar({ shell, brandText, links, buttonLabel, buttonHref }: { shell: ShellData; brandText: string; links: BarLinkProps[]; buttonLabel: string; buttonHref: string }) {
  return (
    <header className="border-b border-neutral-200 bg-(--surface)">
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-6 py-4">
        <BarLink href="/" className="text-lg font-semibold">
          {brandText ? brandText : shell.logoSrc ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={shell.logoSrc} alt={shell.siteName} className="h-8 w-auto" />
          ) : shell.siteName}
        </BarLink>
        <nav aria-label="Main" className="flex items-center gap-5 text-sm">
          {links.map((l, i) => <BarLink key={`${l.href}-${i}`} href={l.href} className="hover:underline">{l.label}</BarLink>)}
          {buttonLabel ? <BarLink href={buttonHref} className="rounded-(--radius) bg-(--accent) px-3 py-2 font-medium text-(--accent-fg) hover:bg-(--accent-hover)">{buttonLabel}</BarLink> : null}
        </nav>
      </div>
    </header>
  );
}

export function SiteFooterBar({ shell, copyright, links, showContact }: { shell: ShellData; copyright: string; links: BarLinkProps[]; showContact: boolean }) {
  return (
    <footer className="border-t border-neutral-200 bg-(--surface)">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-6 py-6 text-sm text-neutral-600">
        <p>{copyright ? copyright : `\u00a9 ${new Date().getFullYear()} ${shell.siteName}`}</p>
        <nav aria-label="Footer" className="flex flex-wrap gap-5">
          {links.map((l, i) => <BarLink key={`${l.href}-${i}`} href={l.href} className="hover:underline">{l.label}</BarLink>)}
          {showContact && shell.contactEmail ? <a href={`mailto:${shell.contactEmail}`} className="hover:underline">Contact</a> : null}
        </nav>
      </div>
    </footer>
  );
}
