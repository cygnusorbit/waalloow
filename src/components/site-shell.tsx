import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { CookieNotice } from "@/components/cookie-notice";
import { getRequestTenant } from "@/core/auth/request-context";
import { parseSecretsKey } from "@/core/crypto/secrets";
import { getDb } from "@/core/db/client";
import { maintenanceNotice } from "@/core/ops/ops";
import { getGeneralSettings, getLegalSettings } from "@/core/settings/platform-settings";
import { getBrandFlags } from "@/core/site/brand";
import { getThemeChoice } from "@/core/themes/service";
import { themeVars } from "@/core/themes/themes";

async function Frame({ children }: { children: ReactNode }) {
  const { tenant } = await getRequestTenant();
  const style = themeVars(await getThemeChoice(getDb(), tenant.id)) as React.CSSProperties;
  const general = await getGeneralSettings(getDb(), tenant.id);
  const siteName = general.businessName || tenant.name;
  const legal = await getLegalSettings(getDb(), tenant.id);
  const brand = await getBrandFlags(getDb(), tenant.id);
  const maintenance = await maintenanceNotice(getDb(), tenant.id, parseSecretsKey(process.env.SECRETS_KEY));
  return (
    <div style={style} className="flex min-h-screen flex-col bg-(--page-bg) text-neutral-900">
      <header className="border-b border-neutral-200 bg-(--surface)">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-6 py-4">
          <Link href="/" className="text-lg font-semibold">
            {brand.logo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={`/brand/logo?v=${encodeURIComponent(brand.logo)}`} alt={siteName} className="h-8 w-auto" />
            ) : siteName}
          </Link>
          <nav aria-label="Main" className="flex items-center gap-5 text-sm">
            <Link href="/pricing" className="hover:underline">Pricing</Link>
            <Link href="/free-backgrounds" className="hover:underline">Free backgrounds</Link>
            <Link href="/login" className="hover:underline">Log in</Link>
            <Link href="/signup" className="rounded-(--radius) bg-(--accent) px-3 py-2 font-medium text-(--accent-fg) hover:bg-(--accent-hover)">Get a free sample</Link>
          </nav>
        </div>
      </header>
      {maintenance ? (
        <div role="alert" className="border-b border-red-300 bg-red-50 px-6 py-2 text-center text-sm text-red-900">{maintenance}</div>
      ) : null}
      <main className="flex-1">{children}</main>
      <CookieNotice />
      <footer className="border-t border-neutral-200 bg-(--surface)">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-6 py-6 text-sm text-neutral-600">
          <p>&copy; {new Date().getFullYear()} {siteName}</p>
          <nav aria-label="Footer" className="flex gap-5">
            <Link href="/pricing" className="hover:underline">Pricing</Link>
            <Link href="/free-backgrounds" className="hover:underline">Free backgrounds</Link>
            <Link href="/login" className="hover:underline">Log in</Link>
            <a href={legal.privacyUrl || "/privacy"} className="hover:underline">Privacy policy</a>
            <a href={legal.termsUrl || "/terms"} className="hover:underline">Terms</a>
            <Link href="/cookies" className="hover:underline">Cookie policy</Link>
            <Link href="/generated-content-terms" className="hover:underline">Generated content terms</Link>
            {general.contactEmail ? <a href={`mailto:${general.contactEmail}`} className="hover:underline">Contact</a> : null}
          </nav>
        </div>
      </footer>
    </div>
  );
}

/** Header, footer and theme for public pages. Reads the request, so it sits inside Suspense. */
export function SiteShell({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={null}>
      <Frame>{children}</Frame>
    </Suspense>
  );
}
