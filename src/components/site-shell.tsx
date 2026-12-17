import { Render } from "@puckeditor/core/rsc";
import { Suspense, type ReactNode } from "react";
import { CookieNotice } from "@/components/cookie-notice";
import { SiteFooterBar, SiteHeaderBar } from "@/components/site-bars";
import { getRequestTenant } from "@/core/auth/request-context";
import { parseSecretsKey } from "@/core/crypto/secrets";
import { getDb } from "@/core/db/client";
import { maintenanceNotice } from "@/core/ops/ops";
import { pageConfig } from "@/core/pages/config";
import { getPublishedBySlug } from "@/core/pages/service";
import { defaultFooter, defaultHeader, shellContent, SHELL_SLUGS } from "@/core/pages/shell-pages";
import { loadSiteData } from "@/core/pages/site-data";
import { getGeneralSettings, getLegalSettings } from "@/core/settings/platform-settings";
import { getBrandFlags } from "@/core/site/brand";
import { getThemeChoice } from "@/core/themes/service";
import { themeVars } from "@/core/themes/themes";

async function Frame({ children }: { children: ReactNode }) {
  const { tenant } = await getRequestTenant();
  const db = getDb();
  const style = themeVars(await getThemeChoice(db, tenant.id)) as React.CSSProperties;
  const general = await getGeneralSettings(db, tenant.id);
  const siteName = general.businessName || tenant.name;
  const legal = await getLegalSettings(db, tenant.id);
  const brand = await getBrandFlags(db, tenant.id);
  const maintenance = await maintenanceNotice(db, tenant.id, parseSecretsKey(process.env.SECRETS_KEY));
  const shell = { siteName, logoSrc: brand.logo ? `/brand/logo?v=${encodeURIComponent(brand.logo)}` : "", contactEmail: general.contactEmail };
  // A published page with the address site-header or site-footer replaces the built-in header or footer. No page, a draft or an empty page: the built-in one.
  const headerPage = shellContent((await getPublishedBySlug(db, tenant.id, SHELL_SLUGS.header))?.data);
  const footerPage = shellContent((await getPublishedBySlug(db, tenant.id, SHELL_SLUGS.footer))?.data);
  const site = headerPage || footerPage ? await loadSiteData(db, tenant) : null;
  const header = headerPage ? <Render config={pageConfig} data={headerPage as never} metadata={{ site }} /> : <SiteHeaderBar shell={shell} {...defaultHeader()} />;
  const footer = footerPage ? <Render config={pageConfig} data={footerPage as never} metadata={{ site }} /> : <SiteFooterBar shell={shell} {...defaultFooter(legal.privacyUrl, legal.termsUrl)} showContact />;
  return (
    <div style={style} className="flex min-h-screen flex-col bg-(--page-bg) text-neutral-900">
      {header}
      {maintenance ? (
        <div role="alert" className="border-b border-red-300 bg-red-50 px-6 py-2 text-center text-sm text-red-900">{maintenance}</div>
      ) : null}
      <main className="flex-1">{children}</main>
      <CookieNotice />
      {footer}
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
