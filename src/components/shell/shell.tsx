"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useId, useState, useSyncExternalStore, type CSSProperties, type ReactNode } from "react";
import { Icon, type IconName } from "@/components/ui/icons";
import { ShellCustomizer } from "@/components/shell/shell-customizer";
import { ShellSearch, type SearchItem } from "@/components/shell/shell-search";
import { COOKIE_NAME, cookieValue, resolvePrefs, shellAttrs, type ShellPrefs } from "@/core/shell/prefs";
import type { UiLabels } from "@/core/site/ui-labels";
import { accentVars } from "@/core/themes/themes";

export type NavItem = { key: string; label: string; href: string };
export type NavGroup = { group: string; items: NavItem[] };

type ShellProps = {
  /** admin = Master and staff area; app = customer area. */
  variant: "admin" | "app";
  brand: { name: string; href: string };
  /** The first link, outside any group (Dashboard in the admin, Home in the app). */
  home?: { label: string; href: string };
  groups: NavGroup[];
  /** Every word on the shell controls and the Customizer (Menu & Labels settings). */
  labels: UiLabels;
  /** The platform's look for everyone: built-in defaults plus what the Master set on Appearance defaults. */
  defaults: ShellPrefs;
  /** What this person changed (from the cookie). */
  own: Partial<ShellPrefs>;
  /** Whether the theme's own side menu is dark, for the Semi dark switch. */
  semiDarkDefault: boolean;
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
  [/account/i, "user"],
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

/** One menu row: 38 px high, 12 px in from each side, 6 px corners, 15 px text. */
const ROW = "shell-row mx-3 flex h-9.5 items-center rounded-md px-3 text-[0.9375rem] leading-[1.375]";
/** A sub-menu row: at least as high as ROW, and taller when the label wraps to a second line. */
const SUB_ROW = "shell-row mx-3 flex min-h-9.5 items-center rounded-md px-3 py-1.5 text-[0.9375rem] leading-[1.375]";
/** The current page: the accent fading in from the left, with a soft glow of the same colour. */
const LINK_ACTIVE =
  "bg-[linear-gradient(270deg,color-mix(in_srgb,var(--sidebar-active)_70%,transparent),var(--sidebar-active))] text-(--sidebar-active-fg) shadow-[0_2px_6px_0_color-mix(in_srgb,var(--sidebar-active)_30%,transparent)]";
const LINK_IDLE = "text-sidebar-ink hover:bg-sidebar-hover";
const FOCUS = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--sidebar-active)";
const ICON_BUTTON = "rounded-full p-2 text-ink hover:bg-shell focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary";

const YEAR = 60 * 60 * 24 * 365;
const cookieTail = () => `; path=/; samesite=lax${window.location.protocol === "https:" ? "; secure" : ""}`;
const writeCookie = (own: Partial<ShellPrefs>) => {
  document.cookie = `${COOKIE_NAME}=${cookieValue(own)}; max-age=${YEAR}${cookieTail()}`;
};
const clearCookie = () => {
  document.cookie = `${COOKIE_NAME}=; max-age=0${cookieTail()}`;
};

const DARK_QUERY = "(prefers-color-scheme: dark)";
const subscribeDevice = (notify: () => void) => {
  const q = window.matchMedia(DARK_QUERY);
  q.addEventListener("change", notify);
  return () => q.removeEventListener("change", notify);
};
const deviceIsDark = () => window.matchMedia(DARK_QUERY).matches;

function NavSection({ group, activeHref }: { group: NavGroup; activeHref: string | null }) {
  const panelId = useId();
  const containsActive = group.items.some((i) => i.href === activeHref);
  const [manual, setManual] = useState<boolean | null>(null);
  const open = manual ?? containsActive;

  return (
    <li className="mt-1.5">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        aria-label={group.group}
        onClick={() => setManual(!open)}
        className={`${ROW} w-[calc(100%-1.5rem)] gap-2 text-sidebar-ink ${containsActive ? "bg-sidebar-hover" : "hover:bg-sidebar-hover"} ${FOCUS}`}
      >
        <Icon name={groupIcon(group.group)} className="h-5.5 w-5.5 shrink-0" />
        <span className="shell-label flex-1 truncate text-start">{group.group}</span>
        <Icon name="chevron" className={`shell-label h-4 w-4 shrink-0 transition-transform motion-reduce:transition-none ${open ? "rotate-90" : "rtl:-scale-x-100"}`} />
      </button>
      {open ? (
        <ul id={panelId} className="shell-sub">
          {group.items.map((i) => {
            const active = i.href === activeHref;
            return (
              <li key={i.key} className="mt-1.5">
                <Link href={i.href} aria-current={active ? "page" : undefined} className={`${SUB_ROW} gap-5 ${active ? LINK_ACTIVE : LINK_IDLE} ${FOCUS}`}>
                  <span aria-hidden="true" className={`h-2.5 w-2.5 shrink-0 rounded-full border border-current ${active ? "bg-current" : ""}`} />
                  <span className="min-w-0 break-words">{i.label}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      ) : null}
    </li>
  );
}

export function Shell({ variant, brand, home, groups, labels, defaults, own: initialOwn, semiDarkDefault, topbar, banners, sidebarFooter, footerNote, style, children }: ShellProps) {
  const pathname = usePathname();
  const [drawerPath, setDrawerPath] = useState<string | null>(null);
  const [own, setOwn] = useState<Partial<ShellPrefs>>(initialOwn);
  const [panelOpen, setPanelOpen] = useState(false);
  // After the button collapses the menu, keep it collapsed until the pointer has left it once.
  const [hold, setHold] = useState(false);
  const prefs = resolvePrefs(defaults, own);
  const deviceDark = useSyncExternalStore(subscribeDevice, deviceIsDark, () => false);
  const isDark = prefs.mode === "dark" || (prefs.mode === "system" && deviceDark);
  // The drawer belongs to one address, so it closes by itself when the page changes.
  const drawerOpen = drawerPath === pathname;
  const activeHref = bestMatch(pathname, groups.flatMap((g) => g.items.map((i) => i.href)));
  const homeActive = Boolean(home) && pathname === home?.href;
  const searchItems: SearchItem[] = [
    ...(home ? [{ label: home.label, group: "", href: home.href }] : []),
    ...groups.flatMap((g) => g.items.map((i) => ({ label: i.label, group: g.group, href: i.href }))),
  ];

  const change = (patch: Partial<ShellPrefs>) => {
    const next = { ...own, ...patch };
    setOwn(next);
    writeCookie(next);
  };
  const reset = () => {
    setOwn({});
    clearCookie();
  };

  useEffect(() => {
    if (!drawerOpen && !panelOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setDrawerPath(null);
      setPanelOpen(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [drawerOpen, panelOpen]);

  const rootStyle = { ...style, ...(prefs.primary ? accentVars(prefs.primary) : {}) } as CSSProperties;
  const collapsed = prefs.menu === "collapsed";

  return (
    <div className={`shell ${variant === "admin" ? "shell-admin" : ""} min-h-screen bg-shell text-muted`} style={rootStyle} {...shellAttrs(prefs)}>
      {drawerOpen ? <div aria-hidden="true" className="fixed inset-0 z-30 bg-black/40 lg:hidden" onClick={() => setDrawerPath(null)} /> : null}

      <aside
        data-hold={hold ? "" : undefined}
        onMouseLeave={() => setHold(false)}
        className={`shell-aside fixed inset-y-0 start-0 z-40 flex w-65 flex-col bg-sidebar text-sidebar-ink shadow-menu transition-[transform,visibility,width] duration-200 motion-reduce:transition-none ${
          drawerOpen ? "" : "shell-aside-closed"
        }`}
      >
        <div className="shell-brand flex h-16 shrink-0 items-center pe-4">
          <Link href={brand.href} className="shell-brand-link flex min-w-0 flex-1 items-center gap-3.5 ps-5.5 text-[1.375rem] font-bold leading-none text-sidebar-ink">
            <span aria-hidden="true" className="flex h-6 w-8 shrink-0 items-center justify-center rounded-md bg-(--sidebar-active) text-sm font-bold text-(--sidebar-active-fg)">
              {brand.name.charAt(0).toUpperCase()}
            </span>
            <span className="shell-label truncate">{brand.name}</span>
          </Link>
          <button
            type="button"
            aria-label={collapsed ? labels.expandMenu : labels.collapseMenu}
            aria-pressed={collapsed}
            onClick={() => {
              change({ menu: collapsed ? "expanded" : "collapsed" });
              setHold(!collapsed);
            }}
            className={`shell-label hidden rounded-full p-0.5 text-sidebar-ink hover:bg-sidebar-hover lg:block ${FOCUS}`}
          >
            <Icon name={collapsed ? "circle" : "dot"} className="h-5 w-5" />
          </button>
        </div>
        <nav aria-label={variant === "admin" ? "Admin" : "Main"} className="flex-1 overflow-y-auto py-1 pb-4">
          <ul>
            {home ? (
              <li className="mt-1.5">
                <Link href={home.href} aria-label={home.label} aria-current={homeActive ? "page" : undefined} className={`${ROW} gap-2 ${homeActive ? LINK_ACTIVE : LINK_IDLE} ${FOCUS}`}>
                  <Icon name="home" className="h-5.5 w-5.5 shrink-0" />
                  <span className="shell-label truncate">{home.label}</span>
                </Link>
              </li>
            ) : null}
            {groups.map((g) => (
              <NavSection key={g.group} group={g} activeHref={activeHref} />
            ))}
          </ul>
        </nav>
        {sidebarFooter ? <div className="shell-label shrink-0 border-t border-sidebar-line p-4 text-sm">{sidebarFooter}</div> : null}
      </aside>

      <div className="flex min-h-screen flex-col lg:ps-(--menu-w)">
        <div className="shell-nav sticky top-0 z-20 px-4 pt-4 lg:px-6">
          <header className="mx-auto flex h-14 w-full max-w-(--content-w) items-center gap-3 rounded-md bg-card px-6 shadow-nav">
            <button
              type="button"
              aria-label={labels.openMenu}
              onClick={() => setDrawerPath(pathname)}
              className="-ms-1 rounded-md p-1.5 text-ink hover:bg-shell focus-visible:outline-2 focus-visible:outline-primary lg:hidden"
            >
              <Icon name="menu" />
            </button>
            <div className="min-w-0 flex-1">
              <ShellSearch items={searchItems} placeholder={labels.searchPlaceholder} emptyText={labels.searchEmpty} />
            </div>
            <div className="flex items-center gap-2">
              <button type="button" aria-label={isDark ? labels.switchToLight : labels.switchToDark} onClick={() => change({ mode: isDark ? "light" : "dark" })} className={ICON_BUTTON}>
                <Icon name={isDark ? "sun" : "moon"} className="h-5.5 w-5.5" />
              </button>
              {topbar}
            </div>
          </header>
        </div>
        {banners ? <div className="mx-auto w-full max-w-(--content-w) space-y-2 px-4 pt-4 lg:px-6">{banners}</div> : null}
        <main className="mx-auto w-full max-w-(--content-w) flex-1 px-4 py-6 lg:px-6">{children}</main>
        {footerNote ? <footer className="mx-auto w-full max-w-(--content-w) px-4 py-4 text-[0.9375rem] text-muted lg:px-6">{footerNote}</footer> : null}
      </div>

      <ShellCustomizer
        open={panelOpen}
        onOpen={() => setPanelOpen(true)}
        onClose={() => setPanelOpen(false)}
        prefs={prefs}
        semiDarkDefault={semiDarkDefault}
        labels={labels}
        onChange={change}
        onReset={reset}
      />
    </div>
  );
}
