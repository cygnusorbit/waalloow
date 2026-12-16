"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useId, useState, type CSSProperties, type ReactNode } from "react";
import { Icon, type IconName } from "@/components/ui/icons";

export type NavItem = { key: string; label: string; href: string };
export type NavGroup = { group: string; items: NavItem[] };

type ShellProps = {
  /** admin = Master and staff area; app = customer area. */
  variant: "admin" | "app";
  brand: { name: string; href: string };
  /** The first link, outside any group (Dashboard in the admin, Home in the app). */
  home?: { label: string; href: string };
  groups: NavGroup[];
  /** Right side of the top bar. */
  topbar: ReactNode;
  banners?: ReactNode;
  sidebarFooter?: ReactNode;
  footerNote?: ReactNode;
  style?: CSSProperties;
  children: ReactNode;
};

/** Which icon a menu group gets. First match wins; anything unknown gets the grid. */
const GROUP_ICONS: [RegExp, IconName][] = [
  [/backscreen/i, "image"],
  [/creativestudio/i, "sparkles"],
  [/people|customer/i, "users"],
  [/team/i, "users"],
  [/brand/i, "palette"],
  [/billing|plan/i, "card"],
  [/commerce|sales|order/i, "cart"],
  [/email|marketing/i, "mail"],
  [/engage|notice/i, "bell"],
  [/content|page/i, "file"],
  [/module/i, "grid"],
  [/integration/i, "plug"],
  [/system|setting/i, "settings"],
  [/account/i, "user"],
  [/help|support/i, "help"],
];

const groupIcon = (name: string): IconName => GROUP_ICONS.find(([re]) => re.test(name))?.[1] ?? "grid";

/** The item whose address is the longest prefix of the current path, so /x/create beats /x. */
const bestMatch = (pathname: string, hrefs: string[]): string | null =>
  hrefs
    .filter((h) => pathname === h || pathname.startsWith(`${h}/`))
    .sort((a, b) => b.length - a.length)[0] ?? null;

const LINK_ACTIVE = "bg-(--sidebar-active) text-(--sidebar-active-fg) shadow-[0_2px_8px_0_color-mix(in_srgb,var(--sidebar-active)_45%,transparent)]";
const LINK_IDLE = "text-sidebar-ink hover:bg-sidebar-hover";
const FOCUS = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--sidebar-active)";

function NavSection({ group, activeHref }: { group: NavGroup; activeHref: string | null }) {
  const panelId = useId();
  const containsActive = group.items.some((i) => i.href === activeHref);
  const [manual, setManual] = useState<boolean | null>(null);
  const open = manual ?? containsActive;

  return (
    <li>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setManual(!open)}
        className={`flex w-full items-center gap-3 rounded-md px-3 py-2.5 text-[0.9375rem] text-sidebar-ink hover:bg-sidebar-hover ${open ? "bg-sidebar-hover" : ""} ${FOCUS}`}
      >
        <Icon name={groupIcon(group.group)} className="h-5 w-5 shrink-0" />
        <span className="flex-1 truncate text-left">{group.group}</span>
        <Icon name="chevron" className={`h-4 w-4 shrink-0 transition-transform motion-reduce:transition-none ${open ? "rotate-90" : ""}`} />
      </button>
      {open ? (
        <ul id={panelId} className="mt-1 space-y-1">
          {group.items.map((i) => {
            const active = i.href === activeHref;
            return (
              <li key={i.key}>
                <Link
                  href={i.href}
                  aria-current={active ? "page" : undefined}
                  className={`flex items-center gap-3 rounded-md py-2 pl-4 pr-3 text-sm ${active ? LINK_ACTIVE : LINK_IDLE} ${FOCUS}`}
                >
                  <span aria-hidden="true" className={`h-1.5 w-1.5 shrink-0 rounded-full border border-current ${active ? "bg-current" : ""}`} />
                  <span className="truncate">{i.label}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      ) : null}
    </li>
  );
}

export function Shell({ variant, brand, home, groups, topbar, banners, sidebarFooter, footerNote, style, children }: ShellProps) {
  const pathname = usePathname();
  const [drawerPath, setDrawerPath] = useState<string | null>(null);
  // The drawer belongs to one address, so it closes by itself when the page changes.
  const drawerOpen = drawerPath === pathname;
  const activeHref = bestMatch(pathname, groups.flatMap((g) => g.items.map((i) => i.href)));
  const homeActive = Boolean(home) && pathname === home?.href;
  const current = groups.flatMap((g) => g.items.map((i) => ({ group: g.group, item: i }))).find((x) => x.item.href === activeHref);

  useEffect(() => {
    if (!drawerOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setDrawerPath(null);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [drawerOpen]);

  return (
    <div className={`shell ${variant === "admin" ? "shell-admin" : ""} min-h-screen bg-shell text-ink`} style={style}>
      {drawerOpen ? <div aria-hidden="true" className="fixed inset-0 z-30 bg-black/40 lg:hidden" onClick={() => setDrawerPath(null)} /> : null}

      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-65 flex-col border-r border-sidebar-line bg-sidebar text-sidebar-ink transition-[transform,visibility] duration-200 motion-reduce:transition-none lg:visible lg:translate-x-0 ${
          drawerOpen ? "translate-x-0" : "invisible -translate-x-full"
        }`}
      >
        <Link href={brand.href} className="flex h-16 shrink-0 items-center gap-3 px-5 text-xl font-semibold text-sidebar-strong">
          <span aria-hidden="true" className="flex h-8 w-8 items-center justify-center rounded-lg bg-(--sidebar-active) text-base font-bold text-(--sidebar-active-fg)">
            {brand.name.charAt(0).toUpperCase()}
          </span>
          <span className="truncate">{brand.name}</span>
        </Link>
        <nav aria-label={variant === "admin" ? "Admin" : "Main"} className="flex-1 overflow-y-auto px-3 pb-4">
          <ul className="space-y-1">
            {home ? (
              <li>
                <Link
                  href={home.href}
                  aria-current={homeActive ? "page" : undefined}
                  className={`flex items-center gap-3 rounded-md px-3 py-2.5 text-[0.9375rem] ${homeActive ? LINK_ACTIVE : LINK_IDLE} ${FOCUS}`}
                >
                  <Icon name="home" className="h-5 w-5 shrink-0" />
                  <span className="truncate">{home.label}</span>
                </Link>
              </li>
            ) : null}
            {groups.map((g) => (
              <NavSection key={g.group} group={g} activeHref={activeHref} />
            ))}
          </ul>
        </nav>
        {sidebarFooter ? <div className="shrink-0 border-t border-sidebar-line p-4 text-sm">{sidebarFooter}</div> : null}
      </aside>

      <div className="flex min-h-screen flex-col lg:pl-65">
        <div className="sticky top-0 z-20 px-4 pt-3 lg:px-6">
          <header className="flex h-14 items-center gap-3 rounded-lg bg-card/90 px-4 shadow-card backdrop-blur">
            <button
              type="button"
              aria-label="Menu"
              onClick={() => setDrawerPath(pathname)}
              className="-ml-1 rounded-md p-1.5 text-ink hover:bg-shell focus-visible:outline-2 focus-visible:outline-primary lg:hidden"
            >
              <Icon name="menu" />
            </button>
            <p className="min-w-0 flex-1 truncate text-sm">
              {current ? (
                <>
                  <span className="text-muted">{current.group}</span>
                  <span aria-hidden="true" className="mx-2 text-faint">/</span>
                  <span className="font-medium text-ink">{current.item.label}</span>
                </>
              ) : homeActive && home ? (
                <span className="font-medium text-ink">{home.label}</span>
              ) : null}
            </p>
            <div className="flex items-center gap-2">{topbar}</div>
          </header>
        </div>
        {banners ? <div className="space-y-2 px-4 pt-4 lg:px-6">{banners}</div> : null}
        <main className="flex-1 px-4 py-6 lg:px-6">{children}</main>
        {footerNote ? <footer className="px-4 pb-6 text-xs text-faint lg:px-6">{footerNote}</footer> : null}
      </div>
    </div>
  );
}
